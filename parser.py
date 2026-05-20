import re

def parse_test_cases(text):
    """
    Parses a test case markdown or text file into a structured list of test cases.
    
    Format:
    I. Category Name
    1.
        C: "Message"
        S: "Expected Response"
        Case 1 : Branch Name
            S: "Expected Branch Response"
    """
    categories = []
    current_category = None
    current_scenario = None
    
    lines = text.splitlines()
    
    # Regex definitions
    category_regex = re.compile(r'^\s*([IVXLCDM]+|[A-Za-z]+)\.\s*(.+)$')
    scenario_regex = re.compile(r'^\s*(\d+)\.\s*$')
    dialogue_regex = re.compile(r'^\s*(C|S)\s*:\s*(.*)$')
    case_regex = re.compile(r'^\s*Case\s+([^:]+)\s*:\s*(.*)$')
    
    for line_idx, raw_line in enumerate(lines):
        line = raw_line.strip()
        if not line:
            continue
            
        # 1. Parse Category Header (e.g. "I. Đối thoại chào hỏi")
        cat_match = category_regex.match(line)
        if cat_match:
            cat_num, cat_title = cat_match.groups()
            current_category = {
                "id": cat_num.strip(),
                "title": cat_title.strip(),
                "scenarios": []
            }
            categories.append(current_category)
            current_scenario = None
            continue
            
        # 2. Parse Scenario Index (e.g. "1.")
        scen_match = scenario_regex.match(line)
        if scen_match:
            if not current_category:
                current_category = {
                    "id": "General",
                    "title": "General Dialogues",
                    "scenarios": []
                }
                categories.append(current_category)
                
            scen_num = scen_match.group(1)
            current_scenario = {
                "id": scen_num.strip(),
                "common_steps": [],
                "cases": {},      # Case Title -> list of steps
                "current_case": None
            }
            current_category["scenarios"].append(current_scenario)
            continue
            
        # 3. Parse Scenario Details if within a scenario
        if current_scenario:
            # Check for conditional case headers (e.g. "Case 1 : Còn hàng")
            case_match = case_regex.match(line)
            if case_match:
                case_id, case_title = case_match.groups()
                case_name = f"Case {case_id.strip()}: {case_title.strip()}"
                current_scenario["cases"][case_name] = []
                current_scenario["current_case"] = case_name
                continue
                
            # Check for Customer or Shop dialogues (e.g. C: "Chào shop." or S: "Xin chào...")
            dial_match = dialogue_regex.match(line)
            if dial_match:
                role_char, content = dial_match.groups()
                content = content.strip()
                
                # Strip leading and trailing quotes if present
                if content.startswith('"') and content.endswith('"'):
                    content = content[1:-1]
                elif content.startswith("'") and content.endswith("'"):
                    content = content[1:-1]
                
                # Extract slash-separated options for user message
                options = []
                if role_char == 'C' and '/' in content and not (content.startswith('<') and content.endswith('>')):
                    options = [opt.strip() for opt in content.split('/') if opt.strip()]
                
                step = {
                    "role": "user" if role_char == 'C' else "assistant",
                    "content": content,
                    "options": options
                }
                
                # Append steps to appropriate bucket
                if current_scenario["current_case"]:
                    current_scenario["cases"][current_scenario["current_case"]].append(step)
                else:
                    current_scenario["common_steps"].append(step)
                    
    # Flatten the parsed hierarchical scenarios into single executable test paths
    flattened_test_cases = []
    
    for cat in categories:
        for scen in cat["scenarios"]:
            common = scen["common_steps"]
            cases = scen["cases"]
            cat_display = f"{cat['id']}. {cat['title']}"
            
            if not cases:
                # Simple sequential scenario with no branching
                test_case_id = f"{cat['id']}_{scen['id']}_default"
                test_case_title = f"Scenario {scen['id']}"
                
                flattened_test_cases.append({
                    "id": test_case_id,
                    "category": cat_display,
                    "scenario_id": scen["id"],
                    "case_name": "Default",
                    "title": test_case_title,
                    "steps": common
                })
            else:
                # Branching scenarios: Create a separate test path for each Case branch
                for case_name, case_steps in cases.items():
                    # Generate a clean ID
                    clean_case = re.sub(r'[^a-zA-Z0-9_]', '', case_name.replace(' ', '_'))
                    test_case_id = f"{cat['id']}_{scen['id']}_{clean_case}"
                    test_case_title = f"Scenario {scen['id']} ({case_name})"
                    
                    combined_steps = common + case_steps
                    
                    flattened_test_cases.append({
                        "id": test_case_id,
                        "category": cat_display,
                        "scenario_id": scen["id"],
                        "case_name": case_name,
                        "title": test_case_title,
                        "steps": combined_steps
                    })
                    
    return flattened_test_cases

if __name__ == '__main__':
    # A simple self-test
    sample = """
    I. Đối thoại chào hỏi 
    1.
        C: "Chào shop./Hello/Xin chào"
        S: "Chào bạn đến với shop X , bạn cần tư vấn gì ạ ? "

    II. Đối thoại mua hàng
    1. 
        C: "Tôi muốn mua sản phẩm này "
        C: "<Hình ảnh>"
        Case 1 : Còn hàng
            S: " Sản phẩm này shop vẫn còn. Bạn có yêu cầu gì về size, màu sắc hay chất liệu không ?"
        Case 2 : Hết hàng 
            S: " Sản phẩm này hiện tại shop hết hàng ạ. Bạn có muốn tham khảo thêm sản phẩm tương tự không ạ ?"
    """
    import json
    parsed = parse_test_cases(sample)
    print(json.dumps(parsed, indent=2, ensure_ascii=False))
