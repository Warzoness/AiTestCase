/**
 * ==========================================================================
 * AI CHATBOT TEST CASE RUNNER - CLIENT CONTROLLER (VANILLA JS)
 * ==========================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
    
    // Application State
    const state = {
        testCases: [],
        activeCase: null,
        activeStepIndex: -1,
        
        // Customizations for the active case
        selectedUserOptions: {}, // stepIndex -> text string chosen
        editedUserSteps: {},      // stepIndex -> custom text edited by user
        
        isTesting: false,
        testHistoryResults: {},  // caseId -> { isPassed: bool, score: float, latency: int, code: int }
    };

    // DOM Elements - Sidebar
    const dropZone = document.getElementById('file-drop-zone');
    const fileInput = document.getElementById('file-input');
    const fileLoadedInfo = document.getElementById('file-loaded-info');
    const casesCountBadge = document.getElementById('cases-count-badge');
    const caseSearch = document.getElementById('case-search');
    const testCasesTree = document.getElementById('test-cases-tree');
    const btnBatchRun = document.getElementById('btn-batch-run');
    
    // DOM Elements - Config
    const btnToggleConfig = document.getElementById('btn-toggle-config');
    const configFieldsContainer = document.getElementById('config-fields-container');
    const configUrl = document.getElementById('config-url');
    const configApiKey = document.getElementById('config-api-key');
    const configCustomerId = document.getElementById('config-customer-id');
    const configBusinessId = document.getElementById('config-business-id');

    // DOM Elements - Workspace
    const currentCaseCategory = document.getElementById('current-case-category');
    const currentCaseTitle = document.getElementById('current-case-title');
    const btnResetCase = document.getElementById('btn-reset-case');
    const chatMessagesContainer = document.getElementById('chat-messages-container');
    const payloadPreviewCode = document.getElementById('payload-preview-code');
    const btnCopyPayload = document.getElementById('btn-copy-payload');

    // DOM Elements - Testing Hub
    const connectionStatus = document.getElementById('connection-status');
    const btnRunSingleTest = document.getElementById('btn-run-single-test');
    const testingLoader = document.getElementById('testing-loader');
    const resultOverview = document.getElementById('result-overview');
    const resStatusCode = document.getElementById('res-status-code');
    const resLatency = document.getElementById('res-latency');
    const resMatch = document.getElementById('res-match');
    const resultStatusBanner = document.getElementById('result-status-banner');
    
    const comparisonCardEl = document.getElementById('comparison-card-el');
    const diffExpected = document.getElementById('diff-expected');
    const diffActual = document.getElementById('diff-actual');
    
    const rawResponseCardEl = document.getElementById('raw-response-card-el');
    const responsePreviewCode = document.getElementById('response-preview-code');
    const btnCopyResponse = document.getElementById('btn-copy-response');

    // DOM Elements - Batch Modal
    const batchModal = document.getElementById('batch-modal');
    const btnCloseBatchModal = document.getElementById('btn-close-batch-modal');
    const btnCloseBatchFooter = document.getElementById('btn-close-batch-footer');
    const batchProgressCircle = document.getElementById('batch-progress-circle');
    const batchPercentage = document.getElementById('batch-percentage');
    const batchFraction = document.getElementById('batch-fraction');
    const batchPassedCount = document.getElementById('batch-passed-count');
    const batchFailedCount = document.getElementById('batch-failed-count');
    const batchAvgLatency = document.getElementById('batch-avg-latency');
    const batchBarFillEl = document.getElementById('batch-bar-fill-el');
    const batchResultsTbody = document.getElementById('batch-results-tbody');

    // DOM Elements - Toast Notification
    const toast = document.getElementById('toast');
    const toastText = document.getElementById('toast-text');

    /**
     * ==========================================================================
     * TOAST NOTIFICATION UTILITY
     * ==========================================================================
     */
    function showToast(message, type = 'info') {
        toastText.textContent = message;
        toast.className = 'toast-notification';
        
        if (type === 'success') toast.classList.add('success');
        if (type === 'error') toast.classList.add('error');
        
        toast.classList.remove('hidden');
        
        // Hide after 3 seconds
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    }

    /**
     * ==========================================================================
     * INITIALIZATION & SAMPLE FILE PRELOAD
     * ==========================================================================
     */
    async function init() {
        showToast("Đang tải kịch bản kiểm thử mặc định...");
        
        try {
            const res = await fetch('/api/load-sample');
            const data = await res.json();
            
            if (data.success) {
                fileLoadedInfo.textContent = data.filename;
                loadTestCases(data.test_cases);
                showToast("Kịch bản mặc định được tải thành công!", "success");
            } else {
                showToast("Không tìm thấy file kịch bản mặc định", "error");
                testCasesTree.innerHTML = '<div class="tree-placeholder">Hãy kéo thả file kịch bản của bạn để bắt đầu</div>';
            }
        } catch (err) {
            console.error(err);
            showToast("Lỗi hệ thống khi tải kịch bản mặc định", "error");
            testCasesTree.innerHTML = '<div class="tree-placeholder">Hãy kéo thả file kịch bản của bạn để bắt đầu</div>';
        }
    }

    /**
     * ==========================================================================
     * CONFIG PANEL COLLAPSIBLE CONTROL
     * ==========================================================================
     */
    btnToggleConfig.addEventListener('click', () => {
        const isCollapsed = btnToggleConfig.classList.toggle('collapsed');
        configFieldsContainer.classList.toggle('hidden');
    });

    /**
     * ==========================================================================
     * FILE DRAG & DROP & UPLOAD HANDLERS
     * ==========================================================================
     */
    // Trigger hidden file picker
    dropZone.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    async function handleFileUpload(file) {
        showToast(`Đang tải file: ${file.name}...`);
        
        const formData = new FormData();
        formData.append('file', file);
        
        try {
            const res = await fetch('/api/parse', {
                method: 'POST',
                body: formData
            });
            
            const data = await res.json();
            
            if (data.success) {
                fileLoadedInfo.textContent = file.name;
                loadTestCases(data.test_cases);
                showToast("Phân tích kịch bản thành công!", "success");
            } else {
                showToast(`Lỗi phân tích: ${data.message}`, "error");
            }
        } catch (err) {
            console.error(err);
            showToast("Gặp lỗi khi gửi file kịch bản", "error");
        }
    }

    /**
     * ==========================================================================
     * TEST CASES LOADER & SIDEBAR TREE RENDERER
     * ==========================================================================
     */
    function loadTestCases(cases) {
        state.testCases = cases;
        state.testHistoryResults = {}; // Reset result history for new file
        
        casesCountBadge.textContent = `${cases.length} Cases`;
        
        if (cases.length === 0) {
            testCasesTree.innerHTML = '<div class="tree-placeholder">Không tìm thấy test case nào trong file</div>';
            return;
        }
        
        renderTree(cases);
        
        // Auto select first case
        selectTestCase(cases[0].id);
    }

    function renderTree(cases) {
        testCasesTree.innerHTML = '';
        
        // Group cases by category
        const groups = {};
        cases.forEach(tc => {
            if (!groups[tc.category]) groups[tc.category] = [];
            groups[tc.category].push(tc);
        });
        
        // Generate DOM for each category group
        Object.entries(groups).forEach(([category, groupCases], idx) => {
            const catNode = document.createElement('div');
            catNode.className = 'category-node open'; // Expanded by default
            
            const header = document.createElement('div');
            header.className = 'category-header-node';
            header.innerHTML = `
                <svg class="category-arrow" viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                <span class="category-title" title="${category}">${category}</span>
                <span class="category-badge">${groupCases.length}</span>
            `;
            
            // Collapsible accordion click handler
            header.addEventListener('click', (e) => {
                // Ignore clicks if clicked on badge or sub elements if needed, but simple toggle
                const isOpen = catNode.classList.toggle('open');
            });
            
            const childrenContainer = document.createElement('div');
            childrenContainer.className = 'category-children';
            
            groupCases.forEach(tc => {
                const caseNode = document.createElement('div');
                caseNode.className = 'case-node';
                caseNode.id = `sidebar-case-${tc.id}`;
                
                // Set initial status dot based on preloaded run results (none initially)
                caseNode.innerHTML = `
                    <span class="case-status-indicator"></span>
                    <div class="case-label">
                        <span class="case-name-text">${tc.case_name === 'Default' ? tc.title : tc.case_name}</span>
                        <span class="case-sub-text">Scenario ${tc.scenario_id}</span>
                    </div>
                `;
                
                caseNode.addEventListener('click', () => selectTestCase(tc.id));
                childrenContainer.appendChild(caseNode);
            });
            
            catNode.appendChild(header);
            catNode.appendChild(childrenContainer);
            testCasesTree.appendChild(catNode);
        });
    }

    /**
     * ==========================================================================
     * SEARCH FILTER FOR TEST CASES
     * ==========================================================================
     */
    caseSearch.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        
        const categoryNodes = testCasesTree.querySelectorAll('.category-node');
        
        categoryNodes.forEach(catNode => {
            let visibleChildren = 0;
            const caseNodes = catNode.querySelectorAll('.case-node');
            
            caseNodes.forEach(caseNode => {
                const text = caseNode.textContent.toLowerCase();
                if (text.includes(query)) {
                    caseNode.classList.remove('hidden');
                    visibleChildren++;
                } else {
                    caseNode.classList.add('hidden');
                }
            });
            
            if (visibleChildren > 0) {
                catNode.classList.remove('hidden');
                catNode.classList.add('open'); // Force expand matching folders
            } else {
                catNode.classList.add('hidden');
            }
        });
    });

    /**
     * ==========================================================================
     * ACTIVE TEST CASE CONTROLLER & SIMULATOR RENDERER
     * ==========================================================================
     */
    function selectTestCase(caseId) {
        const testCase = state.testCases.find(tc => tc.id === caseId);
        if (!testCase) return;
        
        state.activeCase = testCase;
        state.selectedUserOptions = {};
        state.editedUserSteps = {};
        
        // Remove active class from all nodes
        document.querySelectorAll('.case-node').forEach(node => node.classList.remove('active'));
        
        // Add active to selected
        const node = document.getElementById(`sidebar-case-${caseId}`);
        if (node) node.classList.add('active');
        
        // Update headers
        currentCaseCategory.textContent = testCase.category;
        currentCaseTitle.textContent = testCase.title;
        
        // Find default step index to test: it is the very last user message in the dialogue
        let lastUserIndex = -1;
        for (let i = 0; i < testCase.steps.length; i++) {
            if (testCase.steps[i].role === 'user') {
                lastUserIndex = i;
            }
        }
        
        state.activeStepIndex = lastUserIndex;
        
        // Reset Result Hub for single runner view (hide results, show Test button)
        resetTestingHubState();
        
        // Render
        renderChat();
        updateRequestPreview();
        
        // Connect UI State indicators
        connectionStatus.textContent = "Sẵn sàng";
        connectionStatus.className = "hub-indicator online";
    }

    function resetTestingHubState() {
        btnRunSingleTest.disabled = (state.activeStepIndex === -1);
        testingLoader.classList.add('hidden');
        resultOverview.classList.add('hidden');
        resultStatusBanner.classList.add('hidden');
        comparisonCardEl.classList.add('hidden');
        rawResponseCardEl.classList.add('hidden');
        
        // Restore pre-cached result if exists
        const cached = state.testHistoryResults[state.activeCase.id];
        if (cached) {
            displayCachedResult(cached);
        }
    }

    function displayCachedResult(cached) {
        resultOverview.classList.remove('hidden');
        resStatusCode.textContent = cached.status_code;
        resStatusCode.className = cached.status_code === 200 ? 'metric-val text-green' : 'metric-val text-red';
        
        resLatency.textContent = `${cached.response_time_ms}ms`;
        resMatch.textContent = `${cached.comparison.similarity_score}%`;
        
        resultStatusBanner.className = 'test-banner';
        resultStatusBanner.classList.remove('hidden');
        
        if (cached.comparison.is_passed) {
            resultStatusBanner.classList.add('pass');
            resultStatusBanner.innerHTML = `
                <svg class="banner-icon" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>TEST PASSED - Độ khớp hoàn toàn đạt tiêu chuẩn (${cached.comparison.similarity_score}%)</span>
            `;
        } else {
            resultStatusBanner.classList.add('fail');
            resultStatusBanner.innerHTML = `
                <svg class="banner-icon" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                <span>TEST FAILED - Phản hồi không khớp với kỳ vọng (${cached.comparison.similarity_score}%)</span>
            `;
        }
        
        if (cached.comparison.expected_diff_html) {
            comparisonCardEl.classList.remove('hidden');
            diffExpected.innerHTML = cached.comparison.expected_diff_html;
            diffActual.innerHTML = cached.comparison.actual_diff_html;
        }
        
        rawResponseCardEl.classList.remove('hidden');
        responsePreviewCode.innerHTML = syntaxHighlightJson(cached.response_json);
    }

    /**
     * ==========================================================================
     * RENDER CHAT SIMULATOR TIMELINE
     * ==========================================================================
     */
    function renderChat() {
        chatMessagesContainer.innerHTML = '';
        
        if (!state.activeCase || state.activeCase.steps.length === 0) {
            chatMessagesContainer.innerHTML = '<div class="tree-placeholder">Không có hội thoại nào</div>';
            return;
        }
        
        const steps = state.activeCase.steps;
        
        steps.forEach((step, idx) => {
            const isUser = step.role === 'user';
            
            // Is this step ignored in the history flow for the current active testing step?
            // Ignored if index is past activeStepIndex AND index is not the expected target (activeStepIndex + 1)
            const isIgnored = idx > (state.activeStepIndex + 1);
            
            // Is this the current target expected response?
            const isExpectedTarget = !isUser && (idx === state.activeStepIndex + 1);
            
            const wrapper = document.createElement('div');
            wrapper.className = `chat-bubble-wrapper ${step.role}`;
            
            if (isExpectedTarget) wrapper.classList.add('expected-target');
            if (isIgnored) wrapper.classList.add('history-ignored');
            if (isUser && idx === state.activeStepIndex) wrapper.classList.add('active-test');
            
            // Sender Badge
            const senderSpan = document.createElement('span');
            senderSpan.className = 'bubble-sender';
            senderSpan.textContent = isUser ? 'KHÁCH HÀNG (C)' : 'CHATBOT SHOP (S)';
            wrapper.appendChild(senderSpan);
            
            // Bubble Core
            const bubble = document.createElement('div');
            bubble.className = 'chat-bubble';
            
            if (isExpectedTarget) {
                bubble.innerHTML = `<span class="expected-badge">KỲ VỌNG</span>${step.content}`;
            } else if (isUser) {
                // Interactive User messages
                if (step.options && step.options.length > 0) {
                    // Pre-fill chosen option or default to first option
                    if (!state.selectedUserOptions[idx]) {
                        state.selectedUserOptions[idx] = step.options[0];
                    }
                    
                    const chosenText = state.selectedUserOptions[idx];
                    
                    bubble.innerHTML = `
                        <div class="bubble-static-text" id="bubble-text-${idx}">${chosenText}</div>
                        <div class="bubble-options-wrapper">
                            <span class="option-select-lbl">BẢN BIẾN THỂ (CHOICES)</span>
                            <select class="bubble-select" id="bubble-select-${idx}">
                                ${step.options.map(opt => `<option value="${opt}" ${opt === chosenText ? 'selected' : ''}>${opt}</option>`).join('')}
                            </select>
                        </div>
                    `;
                } else {
                    // Freeform editable text bubble
                    const textContent = state.editedUserSteps[idx] !== undefined ? state.editedUserSteps[idx] : step.content;
                    bubble.innerHTML = `
                        <textarea class="bubble-editable-text" id="bubble-edit-${idx}" rows="1" placeholder="Nhập tin nhắn..." title="Double-click to edit">${textContent}</textarea>
                    `;
                }
                
                // Clicking a user bubble marks it as the ACTIVE test case target
                bubble.addEventListener('click', (e) => {
                    // Prevent selecting bubble when picking option from select
                    if (e.target.tagName === 'SELECT' || e.target.tagName === 'OPTION' || e.target.tagName === 'TEXTAREA') {
                        return;
                    }
                    
                    state.activeStepIndex = idx;
                    renderChat();
                    updateRequestPreview();
                    resetTestingHubState();
                });
                
            } else {
                // Normal non-interactive Assistant bubble
                bubble.textContent = step.content;
            }
            
            wrapper.appendChild(bubble);
            chatMessagesContainer.appendChild(wrapper);
            
            // Attach event listeners for user input updates
            if (isUser) {
                // Options Dropdown
                const sel = document.getElementById(`bubble-select-${idx}`);
                if (sel) {
                    sel.addEventListener('change', (e) => {
                        const val = e.target.value;
                        state.selectedUserOptions[idx] = val;
                        
                        const textDiv = document.getElementById(`bubble-text-${idx}`);
                        if (textDiv) textDiv.textContent = val;
                        
                        updateRequestPreview();
                    });
                }
                
                // Textarea Change/Auto-growth
                const txt = document.getElementById(`bubble-edit-${idx}`);
                if (txt) {
                    // Auto grow
                    autoGrowTextarea(txt);
                    
                    txt.addEventListener('input', (e) => {
                        autoGrowTextarea(e.target);
                        state.editedUserSteps[idx] = e.target.value;
                        updateRequestPreview();
                    });
                }
            }
        });
        
        // Scroll to the highlighted bubble inside container
        setTimeout(() => {
            const activeNode = chatMessagesContainer.querySelector('.active-test');
            if (activeNode) {
                activeNode.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }, 100);
    }

    function autoGrowTextarea(element) {
        element.style.height = "5px";
        element.style.height = (element.scrollHeight) + "px";
    }

    /**
     * ==========================================================================
     * GENERATE LIVE JSON PAYLOAD AND SYNTAX HIGHLIGHT
     * ==========================================================================
     */
    function updateRequestPreview() {
        if (!state.activeCase || state.activeStepIndex === -1) {
            payloadPreviewCode.textContent = "{}";
            btnRunSingleTest.disabled = true;
            return;
        }
        
        const steps = state.activeCase.steps;
        
        // Gather conversations (history before activeStepIndex)
        const conversations = [];
        for (let i = 0; i < state.activeStepIndex; i++) {
            const step = steps[i];
            let content = step.content;
            
            if (step.role === 'user') {
                if (state.editedUserSteps[i] !== undefined) {
                    content = state.editedUserSteps[i];
                } else if (state.selectedUserOptions[i] !== undefined) {
                    content = state.selectedUserOptions[i];
                }
            }
            
            conversations.push({
                role: step.role,
                content: content
            });
        }
        
        // Current Message
        const currentStep = steps[state.activeStepIndex];
        let currentMessage = currentStep.content;
        
        if (state.editedUserSteps[state.activeStepIndex] !== undefined) {
            currentMessage = state.editedUserSteps[state.activeStepIndex];
        } else if (state.selectedUserOptions[state.activeStepIndex] !== undefined) {
            currentMessage = state.selectedUserOptions[state.activeStepIndex];
        }
        
        const customerId = parseInt(configCustomerId.value) || 6;
        const businessId = parseInt(configBusinessId.value) || 1;
        
        const payload = {
            message: currentMessage,
            conversations: conversations,
            customer_id: customerId,
            business_id: businessId
        };
        
        // Update DOM with pretty JSON syntax highlighted
        payloadPreviewCode.innerHTML = syntaxHighlightJson(payload);
        btnRunSingleTest.disabled = false;
    }

    // Helper to colorize JSON
    function syntaxHighlightJson(jsonObj) {
        let json = JSON.stringify(jsonObj, undefined, 4);
        
        // Escape HTML
        json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        
        // Apply coloring regex
        return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, function (match) {
            let cls = 'json-number';
            if (/^"/.test(match)) {
                if (/:$/.test(match)) {
                    cls = 'json-key';
                } else {
                    cls = 'json-string';
                }
            } else if (/true|false/.test(match)) {
                cls = 'json-boolean';
            } else if (/null/.test(match)) {
                cls = 'json-null';
            }
            return '<span class="' + cls + '">' + match + '</span>';
        });
    }

    /**
     * ==========================================================================
     * TRIGGER SINGLE TEST EXECUTION (POST FETCH TO PROXY)
     * ==========================================================================
     */
    btnRunSingleTest.addEventListener('click', () => runSingleTest());

    async function runSingleTest() {
        if (!state.activeCase || state.activeStepIndex === -1 || state.isTesting) return;
        
        state.isTesting = true;
        btnRunSingleTest.disabled = true;
        
        // UI Loader state
        testingLoader.classList.remove('hidden');
        resultOverview.classList.add('hidden');
        resultStatusBanner.classList.add('hidden');
        comparisonCardEl.classList.add('hidden');
        rawResponseCardEl.classList.add('hidden');
        
        connectionStatus.textContent = "Đang kiểm tra...";
        connectionStatus.className = "hub-indicator error"; // Orange blink
        
        // Get expected reply text (step index is activeStepIndex + 1)
        const expectedStep = state.activeCase.steps[state.activeStepIndex + 1];
        const expectedText = (expectedStep && expectedStep.role === 'assistant') ? expectedStep.content : '';
        
        // Build JSON body
        const steps = state.activeCase.steps;
        const conversations = [];
        for (let i = 0; i < state.activeStepIndex; i++) {
            const step = steps[i];
            let content = step.content;
            if (step.role === 'user') {
                if (state.editedUserSteps[i] !== undefined) content = state.editedUserSteps[i];
                else if (state.selectedUserOptions[i] !== undefined) content = state.selectedUserOptions[i];
            }
            conversations.push({ role: step.role, content: content });
        }
        
        let currentMessage = steps[state.activeStepIndex].content;
        if (state.editedUserSteps[state.activeStepIndex] !== undefined) {
            currentMessage = state.editedUserSteps[state.activeStepIndex];
        } else if (state.selectedUserOptions[state.activeStepIndex] !== undefined) {
            currentMessage = state.selectedUserOptions[state.activeStepIndex];
        }
        
        const payload = {
            url: configUrl.value.trim(),
            api_key: configApiKey.value.trim(),
            customer_id: parseInt(configCustomerId.value) || 6,
            business_id: parseInt(configBusinessId.value) || 1,
            message: currentMessage,
            conversations: conversations,
            expected_response: expectedText
        };
        
        try {
            const res = await fetch('/api/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            const result = await res.json();
            
            if (result.success) {
                // Cache the run result in memory
                state.testHistoryResults[state.activeCase.id] = result;
                
                // Render the testing dashboard with results
                displayCachedResult(result);
                
                // Update sidebar list styling
                const treeNode = document.getElementById(`sidebar-case-${state.activeCase.id}`);
                if (treeNode) {
                    treeNode.classList.remove('passed', 'failed');
                    treeNode.classList.add(result.comparison.is_passed ? 'passed' : 'failed');
                }
                
                showToast("Nhận phản hồi và phân tích xong!", result.comparison.is_passed ? "success" : "error");
            } else {
                showToast(`API Proxy error: ${result.message}`, "error");
            }
        } catch (err) {
            console.error(err);
            showToast("Gặp sự cố khi kết nối API test proxy", "error");
        } finally {
            state.isTesting = false;
            btnRunSingleTest.disabled = false;
            testingLoader.classList.add('hidden');
            connectionStatus.textContent = "Sẵn sàng";
            connectionStatus.className = "hub-indicator online";
        }
    }

    /**
     * ==========================================================================
     * RESET ACTIVE TEST CASE STATE
     * ==========================================================================
     */
    btnResetCase.addEventListener('click', () => {
        if (!state.activeCase) return;
        
        const cid = state.activeCase.id;
        state.selectedUserOptions = {};
        state.editedUserSteps = {};
        
        // Remove sidebar indicator
        const treeNode = document.getElementById(`sidebar-case-${cid}`);
        if (treeNode) treeNode.classList.remove('passed', 'failed');
        
        delete state.testHistoryResults[cid];
        
        selectTestCase(cid);
        showToast("Đã khôi phục kịch bản mặc định", "info");
    });

    /**
     * ==========================================================================
     * COPY TO CLIPBOARD BUTTONS
     * ==========================================================================
     */
    btnCopyPayload.addEventListener('click', () => {
        // Grab code without raw HTML spans
        const steps = state.activeCase.steps;
        const conversations = [];
        for (let i = 0; i < state.activeStepIndex; i++) {
            const step = steps[i];
            let content = step.content;
            if (step.role === 'user') {
                if (state.editedUserSteps[i] !== undefined) content = state.editedUserSteps[i];
                else if (state.selectedUserOptions[i] !== undefined) content = state.selectedUserOptions[i];
            }
            conversations.push({ role: step.role, content: content });
        }
        
        let currentMessage = steps[state.activeStepIndex].content;
        if (state.editedUserSteps[state.activeStepIndex] !== undefined) {
            currentMessage = state.editedUserSteps[state.activeStepIndex];
        } else if (state.selectedUserOptions[state.activeStepIndex] !== undefined) {
            currentMessage = state.selectedUserOptions[state.activeStepIndex];
        }
        
        const payload = {
            message: currentMessage,
            conversations: conversations,
            customer_id: parseInt(configCustomerId.value) || 6,
            business_id: parseInt(configBusinessId.value) || 1
        };
        
        navigator.clipboard.writeText(JSON.stringify(payload, null, 4))
            .then(() => showToast("Đã sao chép request payload!", "success"))
            .catch(() => showToast("Lỗi sao chép bộ nhớ đệm", "error"));
    });

    btnCopyResponse.addEventListener('click', () => {
        const cached = state.testHistoryResults[state.activeCase?.id];
        if (!cached) return;
        
        navigator.clipboard.writeText(JSON.stringify(cached.response_json, null, 4))
            .then(() => showToast("Đã sao chép response body!", "success"))
            .catch(() => showToast("Lỗi sao chép bộ nhớ đệm", "error"));
    });

    /**
     * ==========================================================================
     * BATCH TESTING SEQUENTIAL RUNNER (THE CROWN JEWEL)
     * ==========================================================================
     */
    btnBatchRun.addEventListener('click', () => runBatchTests());
    
    // Close Modal Controls
    btnCloseBatchModal.addEventListener('click', () => batchModal.classList.add('hidden'));
    btnCloseBatchFooter.addEventListener('click', () => batchModal.classList.add('hidden'));
    
    async function runBatchTests() {
        if (state.testCases.length === 0) {
            showToast("Hãy tải file kịch bản lên trước khi chạy!", "error");
            return;
        }
        
        batchModal.classList.remove('hidden');
        batchResultsTbody.innerHTML = '';
        
        const cases = state.testCases;
        const total = cases.length;
        
        // Initialize dashboard state
        updateBatchProgress(0, total, 0, 0, 0);
        
        let passed = 0;
        let failed = 0;
        let totalLatency = 0;
        
        const endpoint = configUrl.value.trim();
        const apiKey = configApiKey.value.trim();
        const customerId = parseInt(configCustomerId.value) || 6;
        const businessId = parseInt(configBusinessId.value) || 1;
        
        // Loop through all test cases in sequence (async synchronous loop to respect backend loading)
        for (let idx = 0; idx < total; idx++) {
            const tc = cases[idx];
            
            // Build Table Row Placeholder
            const tr = document.createElement('tr');
            tr.id = `batch-row-${tc.id}`;
            tr.innerHTML = `
                <td style="font-family: var(--font-mono); font-size: 11px;">${tc.id}</td>
                <td style="color: hsl(var(--accent-primary)); font-weight: 600;">${tc.category.split('. ')[1] || tc.category}</td>
                <td>${tc.case_name === 'Default' ? tc.title : tc.case_name}</td>
                <td style="max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">...</td>
                <td><span class="status-pill pending">Chờ chạy...</span></td>
                <td>--</td>
                <td>--</td>
                <td style="text-align: center;">--</td>
            `;
            batchResultsTbody.appendChild(tr);
            tr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            
            // Find active target user index for the test case
            let targetUserIndex = -1;
            for (let i = 0; i < tc.steps.length; i++) {
                if (tc.steps[i].role === 'user') targetUserIndex = i;
            }
            
            if (targetUserIndex === -1) {
                // Skip if no user steps
                tr.innerHTML = `
                    <td style="font-family: var(--font-mono); font-size: 11px;">${tc.id}</td>
                    <td style="color: hsl(var(--accent-primary)); font-weight: 600;">${tc.category}</td>
                    <td>${tc.case_name}</td>
                    <td style="color: hsl(var(--text-muted));">N/A</td>
                    <td><span class="status-pill fail">Không có bước USER</span></td>
                    <td>0ms</td>
                    <td>0%</td>
                    <td style="text-align: center;">--</td>
                `;
                failed++;
                updateBatchProgress(idx + 1, total, passed, failed, totalLatency);
                continue;
            }
            
            // Fetch Expected Text
            const expectedStep = tc.steps[targetUserIndex + 1];
            const expectedText = (expectedStep && expectedStep.role === 'assistant') ? expectedStep.content : '';
            
            // Build payload history and message
            const conversations = [];
            for (let i = 0; i < targetUserIndex; i++) {
                conversations.push({ role: tc.steps[i].role, content: tc.steps[i].content });
            }
            const message = tc.steps[targetUserIndex].content;
            
            const reqBody = {
                url: endpoint,
                api_key: apiKey,
                customer_id: customerId,
                business_id: businessId,
                message: message,
                conversations: conversations,
                expected_response: expectedText
            };
            
            // Update table row to "Running"
            tr.querySelector('.status-pill').className = 'status-pill pending';
            tr.querySelector('.status-pill').textContent = 'Đang gọi API...';
            
            try {
                const res = await fetch('/api/test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reqBody)
                });
                
                const data = await res.json();
                
                if (data.success) {
                    // Update state history cache
                    state.testHistoryResults[tc.id] = data;
                    
                    // Increment results
                    if (data.comparison.is_passed) passed++;
                    else failed++;
                    
                    totalLatency += data.response_time_ms;
                    
                    // Update Sidebar styling
                    const sidebarNode = document.getElementById(`sidebar-case-${tc.id}`);
                    if (sidebarNode) {
                        sidebarNode.classList.remove('passed', 'failed');
                        sidebarNode.classList.add(data.comparison.is_passed ? 'passed' : 'failed');
                    }
                    
                    // Update row with real stats
                    tr.innerHTML = `
                        <td style="font-family: var(--font-mono); font-size: 11px;">${tc.id}</td>
                        <td style="color: hsl(var(--accent-primary)); font-weight: 600;">${tc.category.split('. ')[1] || tc.category}</td>
                        <td>${tc.case_name === 'Default' ? tc.title : tc.case_name}</td>
                        <td title="${expectedText}" style="max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${expectedText}</td>
                        <td><span class="status-pill ${data.comparison.is_passed ? 'pass' : 'fail'}">${data.comparison.is_passed ? 'ĐẠT (PASS)' : 'K.KHỚP (FAIL)'}</span></td>
                        <td>${data.response_time_ms}ms</td>
                        <td>${data.comparison.similarity_score}%</td>
                        <td style="text-align: center;">
                            <button class="btn-copy-code" id="btn-batch-view-${tc.id}">Xem chi tiết</button>
                        </td>
                    `;
                    
                    // Attach click handler to View details inside Table
                    document.getElementById(`btn-batch-view-${tc.id}`).addEventListener('click', () => {
                        selectTestCase(tc.id);
                        batchModal.classList.add('hidden');
                    });
                    
                } else {
                    failed++;
                    tr.innerHTML = `
                        <td style="font-family: var(--font-mono); font-size: 11px;">${tc.id}</td>
                        <td style="color: hsl(var(--accent-primary)); font-weight: 600;">${tc.category}</td>
                        <td>${tc.case_name}</td>
                        <td style="color: hsl(var(--text-muted));">Lỗi</td>
                        <td><span class="status-pill fail">LỖI API SYSTEM</span></td>
                        <td>--</td>
                        <td>0%</td>
                        <td style="text-align: center;">--</td>
                    `;
                }
            } catch (err) {
                console.error(err);
                failed++;
                tr.innerHTML = `
                    <td style="font-family: var(--font-mono); font-size: 11px;">${tc.id}</td>
                    <td style="color: hsl(var(--accent-primary)); font-weight: 600;">${tc.category}</td>
                    <td>${tc.case_name}</td>
                    <td style="color: hsl(var(--text-muted));">N/A</td>
                    <td><span class="status-pill fail">LỖI KẾT NỐI</span></td>
                    <td>--</td>
                    <td>0%</td>
                    <td style="text-align: center;">--</td>
                `;
            }
            
            // Redraw progress charts
            updateBatchProgress(idx + 1, total, passed, failed, totalLatency);
        }
        
        showToast(`Hoàn thành đợt kiểm thử! Đạt: ${passed}/${total}`, passed === total ? "success" : "info");
    }

    function updateBatchProgress(run, total, passed, failed, totalLatency) {
        // Percentage
        const pct = total > 0 ? Math.round((run / total) * 100) : 0;
        
        batchPercentage.textContent = `${pct}%`;
        batchFraction.textContent = `${run}/${total} Run`;
        
        batchPassedCount.textContent = passed;
        batchFailedCount.textContent = failed;
        
        const avg = passed + failed > 0 ? Math.round(totalLatency / (passed + failed)) : 0;
        batchAvgLatency.textContent = `${avg}ms`;
        
        // Progress Bar
        batchBarFillEl.style.width = `${pct}%`;
        
        // Circular Progress Ring animation
        // Radius = 50, Circumference = 2 * PI * r = 314.16
        const circleRadius = 50;
        const circumference = 2 * Math.PI * circleRadius;
        const offset = circumference - (pct / 100) * circumference;
        batchProgressCircle.style.strokeDashoffset = offset;
    }

    // Run startup preloads
    init();
});
