import os
import time
import json
import difflib
import requests
from flask import Flask, render_template, request, jsonify
from parser import parse_test_cases

app = Flask(__name__)

# Directory paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEST_FILES_DIR = os.path.join(BASE_DIR, 'test_files')
SAMPLE_FILE_PATH = os.path.join(TEST_FILES_DIR, 'sample_cases.md')

def generate_word_diff(expected, actual):
    """
    Generates word-level diff HTML for visual comparison.
    Green for insertions, red for deletions/mismatches, neutral for matches.
    """
    expected_words = expected.strip().split()
    actual_words = actual.strip().split()
    
    matcher = difflib.SequenceMatcher(None, expected_words, actual_words)
    
    expected_html = []
    actual_html = []
    
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == 'equal':
            # Match
            for word in expected_words[i1:i2]:
                expected_html.append(f'<span class="diff-equal">{word}</span>')
            for word in actual_words[j1:j2]:
                actual_html.append(f'<span class="diff-equal">{word}</span>')
        elif tag == 'replace':
            # Mismatch / replacement
            for word in expected_words[i1:i2]:
                expected_html.append(f'<span class="diff-delete">{word}</span>')
            for word in actual_words[j1:j2]:
                actual_html.append(f'<span class="diff-insert">{word}</span>')
        elif tag == 'delete':
            # Missing in actual
            for word in expected_words[i1:i2]:
                expected_html.append(f'<span class="diff-delete">{word}</span>')
        elif tag == 'insert':
            # Extra in actual
            for word in actual_words[j1:j2]:
                actual_html.append(f'<span class="diff-insert">{word}</span>')
                
    return " ".join(expected_html), " ".join(actual_html)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/load-sample', methods=['GET'])
def load_sample():
    """
    Preloads the default sample test cases.
    """
    try:
        if os.path.exists(SAMPLE_FILE_PATH):
            with open(SAMPLE_FILE_PATH, 'r', encoding='utf-8') as f:
                content = f.read()
            test_cases = parse_test_cases(content)
            return jsonify({
                "success": True,
                "filename": "sample_cases.md",
                "content": content,
                "test_cases": test_cases
            })
        return jsonify({"success": False, "message": "Sample file not found"})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)})

@app.route('/api/parse', methods=['POST'])
def parse_file():
    """
    Parses test cases from uploaded file or raw text.
    """
    try:
        content = ""
        filename = "raw_input.txt"
        
        # Check if file uploaded
        if 'file' in request.files:
            uploaded_file = request.files['file']
            if uploaded_file.filename != '':
                filename = uploaded_file.filename
                content = uploaded_file.read().decode('utf-8')
        # Check if raw text provided in JSON body
        elif request.is_json:
            data = request.get_json()
            content = data.get('text', '')
            filename = data.get('filename', 'editor_input.md')
            
        if not content.strip():
            return jsonify({"success": False, "message": "Nội dung trống"}), 400
            
        test_cases = parse_test_cases(content)
        return jsonify({
            "success": True,
            "filename": filename,
            "test_cases": test_cases
        })
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/test', methods=['POST'])
def proxy_test():
    """
    Proxies request to the Chatbot API, measures response time,
    and performs answer matching/diff analysis.
    """
    try:
        data = request.get_json() or {}
        
        # Extraction & configuration falls back to the defaults in the prompt
        url = data.get('url', 'https://minichatai-production.up.railway.app/api/chat/message')
        api_key = data.get('api_key', 'minichat-ai-core-secret-key')
        customer_id = int(data.get('customer_id', 6))
        business_id = int(data.get('business_id', 1))
        
        message = data.get('message', '')
        conversations = data.get('conversations', [])
        expected_response = data.get('expected_response', '')
        
        # Prepare headers and body
        headers = {
            'Content-Type': 'application/json',
            'x-api-key': api_key
        }
        
        payload = {
            "message": message,
            "conversations": conversations,
            "customer_id": customer_id,
            "business_id": business_id
        }
        
        # Fire request and track time
        start_time = time.time()
        
        try:
            api_response = requests.post(url, json=payload, headers=headers, timeout=20)
            response_time_ms = int((time.time() - start_time) * 1000)
            
            status_code = api_response.status_code
            response_json = {}
            actual_response = ""
            error_message = ""
            
            if status_code == 200:
                try:
                    response_json = api_response.json()
                    # Extract the chatbot response text
                    actual_response = response_json.get('data', {}).get('response', '')
                except ValueError:
                    actual_response = api_response.text
                    error_message = "Phản hồi không phải định dạng JSON hợp lệ"
            else:
                actual_response = api_response.text
                error_message = f"Lỗi HTTP {status_code}"
                
        except requests.exceptions.RequestException as req_err:
            response_time_ms = int((time.time() - start_time) * 1000)
            status_code = 500
            response_json = {}
            actual_response = ""
            error_message = f"Lỗi kết nối API: {str(req_err)}"
            
        # Comparison & Diff calculation
        similarity_score = 0.0
        expected_diff_html = ""
        actual_diff_html = ""
        is_passed = False
        
        if expected_response:
            # Strip trailing/leading spaces & newlines for clean similarity checking
            exp_clean = expected_response.strip()
            act_clean = actual_response.strip()
            
            # Simple matching ratio
            similarity_score = round(difflib.SequenceMatcher(None, exp_clean, act_clean).ratio() * 100, 1)
            
            # Substantial matching: We can consider it PASSED if similarity ratio >= 80%
            # Or if it is a exact match.
            is_passed = (similarity_score >= 80.0)
            
            # Generate styled HTML diffs
            expected_diff_html, actual_diff_html = generate_word_diff(exp_clean, act_clean)
        else:
            similarity_score = 0
            is_passed = True # No expected to match, default pass
            
        return jsonify({
            "success": True,
            "status_code": status_code,
            "response_time_ms": response_time_ms,
            "response_json": response_json if response_json else {"error": actual_response or error_message},
            "actual_response": actual_response,
            "error_message": error_message,
            "comparison": {
                "similarity_score": similarity_score,
                "is_passed": is_passed,
                "expected_diff_html": expected_diff_html,
                "actual_diff_html": actual_diff_html
            },
            "raw_payload_sent": payload
        })
        
    except Exception as e:
        return jsonify({
            "success": False,
            "message": f"Lỗi xử lý request: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Running locally
    app.run(host='0.0.0.0', port=5000, debug=True)
