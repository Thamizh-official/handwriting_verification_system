document.addEventListener("DOMContentLoaded", () => {
    // 1. Tab Management
    const menuItems = document.querySelectorAll(".menu-item");
    const tabContents = document.querySelectorAll(".tab-content");
    const pageTitle = document.getElementById("page-title");
    const pageSubtitle = document.getElementById("page-subtitle");
    
    const pageHeaders = {
        "dashboard-tab": { title: "Analytics Dashboard", subtitle: "Real-time handwriting forgery detection overview" },
        "verify-tab": { title: "Signature Analyzer", subtitle: "Verify query samples against user reference records" },
        "register-tab": { title: "Register User Profile", subtitle: "Add a new client and upload their genuine signature reference" },
        "history-tab": { title: "Verification Logs", subtitle: "Database history of all signature analyses performed" }
    };

    menuItems.forEach(item => {
        item.addEventListener("click", () => {
            const tabId = item.getAttribute("data-tab");
            
            // Toggle active menu item
            menuItems.forEach(m => m.classList.remove("active"));
            item.classList.add("active");
            
            // Toggle active tab content
            tabContents.forEach(content => {
                content.classList.remove("active");
                if (content.id === tabId) {
                    content.classList.add("active");
                }
            });
            
            // Update Page Header Info
            if (pageHeaders[tabId]) {
                pageTitle.textContent = pageHeaders[tabId].title;
                pageSubtitle.textContent = pageHeaders[tabId].subtitle;
            }
            
            // Reload context-specific data
            if (tabId === "dashboard-tab") {
                loadDashboardStats();
                loadRecentVerifications();
                loadUsersList();
            } else if (tabId === "history-tab") {
                loadHistoryLogs();
            }
        });
    });

    // Set Date badge
    const currentDateSpan = document.getElementById("current-date");
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    currentDateSpan.textContent = new Date().toLocaleDateString("en-US", options);

    // 2. Drag & Drop Previews
    setupDropzone("query-dropzone", "query-file", "query-preview-image", "btn-clear-query");
    setupDropzone("ref-dropzone", "ref-file", "ref-preview-image", "btn-clear-ref");

    function setupDropzone(zoneId, inputId, imgId, clearBtnId) {
        const zone = document.getElementById(zoneId);
        const input = document.getElementById(inputId);
        const img = document.getElementById(imgId);
        const clearBtn = document.getElementById(clearBtnId);
        const prompt = zone.querySelector(".dropzone-prompt");
        const preview = zone.querySelector(".dropzone-preview");

        // Trigger file selection on zone click
        zone.addEventListener("click", (e) => {
            // Prevent trigger loop when clicking clear button
            if (e.target.closest(".btn-clear-upload")) return;
            input.click();
        });

        // Drag events
        ["dragenter", "dragover"].forEach(eventName => {
            zone.addEventListener(eventName, (e) => {
                e.preventDefault();
                zone.classList.add("dragover");
            }, false);
        });

        ["dragleave", "drop"].forEach(eventName => {
            zone.addEventListener(eventName, (e) => {
                e.preventDefault();
                zone.classList.remove("dragover");
            }, false);
        });

        // Drop event
        zone.addEventListener("drop", (e) => {
            const dt = e.dataTransfer;
            const files = dt.files;
            if (files.length > 0) {
                input.files = files;
                handleFileSelect(files[0]);
            }
        });

        // Input change event
        input.addEventListener("change", () => {
            if (input.files.length > 0) {
                handleFileSelect(input.files[0]);
            }
        });

        // Clear upload event
        clearBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            input.value = "";
            img.src = "";
            preview.classList.add("d-none");
            prompt.classList.remove("d-none");
        });

        function handleFileSelect(file) {
            if (!file.type.startsWith("image/")) {
                showToast("Invalid file type. Please upload an image file.", "danger");
                input.value = "";
                return;
            }
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onloadend = () => {
                img.src = reader.result;
                prompt.classList.add("d-none");
                preview.classList.remove("d-none");
            };
        }
    }

    // 3. Register User Form Submission
    const registerForm = document.getElementById("register-form");
    registerForm.addEventListener("submit", (e) => {
        e.preventDefault();
        
        const name = document.getElementById("register-name").value;
        const refFileInput = document.getElementById("ref-file");
        
        if (!refFileInput.files || refFileInput.files.length === 0) {
            showToast("Please upload a reference signature image.", "danger");
            return;
        }

        const formData = new FormData();
        formData.append("name", name);
        formData.append("reference_image", refFileInput.files[0]);

        const submitBtn = document.getElementById("btn-register-submit");
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Registering...`;

        fetch("/api/users", {
            method: "POST",
            body: formData
        })
        .then(res => res.json())
        .then(data => {
            if (data.error) {
                showToast(data.error, "danger");
            } else {
                showToast("User profile registered successfully!", "success");
                registerForm.reset();
                // Clear dropzone manually
                document.getElementById("btn-clear-ref").click();
                // Switch to dashboard tab
                document.querySelector('[data-tab="dashboard-tab"]').click();
            }
        })
        .catch(err => {
            console.error(err);
            showToast("Failed to connect to server.", "danger");
        })
        .finally(() => {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<i class="fa-solid fa-user-plus me-2"></i> Register Profile`;
        });
    });

    // 4. Verification View Mechanics
    const selectUser = document.getElementById("select-user");
    const refPreviewContainer = document.getElementById("reference-preview-container");
    const refPreviewImage = document.getElementById("reference-preview-image");
    let usersMap = {};

    // Select user change handler
    selectUser.addEventListener("change", () => {
        const userId = selectUser.value;
        if (userId && usersMap[userId]) {
            refPreviewImage.src = usersMap[userId].reference_image;
            refPreviewContainer.classList.remove("d-none");
        } else {
            refPreviewContainer.classList.add("d-none");
        }
    });

    // load users in drop-down list
    function loadUsersList() {
        fetch("/api/users")
        .then(res => res.json())
        .then(users => {
            selectUser.innerHTML = '<option value="" disabled selected>Choose a user...</option>';
            usersMap = {};
            users.forEach(user => {
                usersMap[user.id] = user;
                const opt = document.createElement("option");
                opt.value = user.id;
                opt.textContent = user.name;
                selectUser.appendChild(opt);
            });
        })
        .catch(err => console.error("Error loading users:", err));
    }

    // reset verification panel
    function resetVerificationForm() {
        refPreviewContainer.classList.add("d-none");
        document.getElementById("btn-clear-query").click();
        
        document.getElementById("results-idle").classList.remove("d-none");
        document.getElementById("results-loading").classList.add("d-none");
        document.getElementById("results-active").classList.add("d-none");
    }

    // 5. Run Verification Inference
    const verifyForm = document.getElementById("verification-form");
    verifyForm.addEventListener("submit", (e) => {
        e.preventDefault();

        const userId = selectUser.value;
        const queryFileInput = document.getElementById("query-file");

        if (!userId) {
            showToast("Please select a registered user profile.", "danger");
            return;
        }
        if (!queryFileInput.files || queryFileInput.files.length === 0) {
            showToast("Please upload a signature to verify.", "danger");
            return;
        }

        const formData = new FormData();
        formData.append("user_id", userId);
        formData.append("query_image", queryFileInput.files[0]);

        // Toggle UI panel states: Idle -> Loading
        document.getElementById("results-idle").classList.add("d-none");
        document.getElementById("results-active").classList.add("d-none");
        document.getElementById("results-loading").classList.remove("d-none");

        // Disable verify button
        const verifyBtn = document.getElementById("btn-run-verification");
        verifyBtn.disabled = true;

        fetch("/api/verify", {
            method: "POST",
            body: formData
        })
        .then(res => res.json())
        .then(data => {
            if (data.error) {
                showToast(data.error, "danger");
                document.getElementById("results-loading").classList.add("d-none");
                document.getElementById("results-idle").classList.remove("d-none");
            } else {
                displayVerificationReport(data);
            }
        })
        .catch(err => {
            console.error(err);
            showToast("Verification request failed.", "danger");
            document.getElementById("results-loading").classList.add("d-none");
            document.getElementById("results-idle").classList.remove("d-none");
        })
        .finally(() => {
            verifyBtn.disabled = false;
        });
    });

    // Draw circular match gauge
    function setGaugeProgress(percent, riskLevel) {
        const circle = document.getElementById("verdict-circle");
        const radius = circle.r.baseVal.value;
        const circumference = 2 * Math.PI * radius;
        
        circle.style.strokeDasharray = `${circumference} ${circumference}`;
        
        // Calculate offset
        const offset = circumference - (percent / 100) * circumference;
        circle.style.strokeDashoffset = offset;
        
        // Change gauge ring color based on Risk Level
        if (riskLevel === "Low Risk") {
            circle.style.stroke = "var(--success)";
            circle.style.filter = "drop-shadow(0 0 8px var(--success-glow))";
        } else if (riskLevel === "Medium Risk") {
            circle.style.stroke = "var(--warning)";
            circle.style.filter = "drop-shadow(0 0 8px var(--warning-glow))";
        } else {
            circle.style.stroke = "var(--danger)";
            circle.style.filter = "drop-shadow(0 0 8px var(--danger-glow))";
        }
    }

    // Display Result Diagnostic Report
    function displayVerificationReport(data) {
        document.getElementById("results-loading").classList.add("d-none");
        const activePanel = document.getElementById("results-active");
        activePanel.classList.remove("d-none");

        // Format dates
        const now = new Date();
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        document.getElementById("report-timestamp").textContent = now.toLocaleDateString("en-US", options) + " @ " + now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

        // Elements
        const statusTxt = document.getElementById("verdict-status");
        const descTxt = document.getElementById("verdict-description");
        const scoreTxt = document.getElementById("gauge-score");
        const riskBadge = document.getElementById("risk-badge");
        const matchScoreText = document.getElementById("match-score-text");
        const riskPctText = document.getElementById("risk-percentage-text");

        const simScore = data.similarity_score;
        const riskScore = data.risk_score !== undefined ? data.risk_score : (100.0 - simScore).toFixed(1);
        const riskLevel = data.risk_level || (simScore >= 80 ? "Low Risk" : (simScore >= 50 ? "Medium Risk" : "High Risk"));

        // Match gauge text
        scoreTxt.textContent = `${simScore}%`;
        if (matchScoreText) matchScoreText.textContent = `${simScore}%`;

        // Update Risk Badge & Verdict Text based on Risk Level & Color
        if (riskLevel === "Low Risk") {
            riskBadge.className = "badge-risk badge-low-risk";
            riskBadge.innerHTML = `<i class="fa-solid fa-shield-check me-1"></i> LOW RISK`;
            
            statusTxt.className = "text-success";
            statusTxt.textContent = "GENUINE";
            
            if (riskPctText) {
                riskPctText.className = "chip-value text-success";
                riskPctText.textContent = `${riskScore}% (Low)`;
            }
            descTxt.textContent = `Authentic match found! High accuracy score is ${simScore}%, with minimal forgery risk (${riskScore}%). Approved as genuine.`;
            
        } else if (riskLevel === "Medium Risk") {
            riskBadge.className = "badge-risk badge-medium-risk";
            riskBadge.innerHTML = `<i class="fa-solid fa-triangle-exclamation me-1"></i> MEDIUM RISK`;
            
            statusTxt.className = "text-warning";
            statusTxt.textContent = "SUSPICIOUS";
            
            if (riskPctText) {
                riskPctText.className = "chip-value text-warning";
                riskPctText.textContent = `${riskScore}% (Medium)`;
            }
            descTxt.textContent = `Moderate matching accuracy (${simScore}%). Handwriting stroke variations detected with ${riskScore}% risk factor. Manual review suggested.`;
            
        } else {
            riskBadge.className = "badge-risk badge-high-risk";
            riskBadge.innerHTML = `<i class="fa-solid fa-circle-xmark me-1"></i> HIGH RISK`;
            
            statusTxt.className = "text-danger";
            statusTxt.textContent = "FORGERY ALERT";
            
            if (riskPctText) {
                riskPctText.className = "chip-value text-danger";
                riskPctText.textContent = `${riskScore}% (High)`;
            }
            descTxt.textContent = `High risk of forgery! Low similarity score of ${simScore}% and severe structural discrepancy (${riskScore}% risk). Verification rejected.`;
        }

        // Run Gauge Animation
        setGaugeProgress(simScore, riskLevel);

        // Images comparison
        document.getElementById("result-ref-img").src = data.reference_url;
        document.getElementById("result-qry-img").src = data.query_url;

        // Analytical Bars
        updateFeatureBar("feat-stroke", data.analysis.stroke_width);
        updateFeatureBar("feat-slant", data.analysis.slant);
        updateFeatureBar("feat-pressure", data.analysis.pressure_variation);
        updateFeatureBar("feat-spacing", data.analysis.spacing);
        updateFeatureBar("feat-loop", data.analysis.loop_patterns);
        
        // Refresh recent logs
        loadRecentVerifications();
        loadDashboardStats();
    }

    function updateFeatureBar(baseId, val) {
        document.getElementById(`${baseId}-val`).textContent = `${val}%`;
        document.getElementById(`${baseId}-bar`).style.width = `${val}%`;
    }

    // 6. Dashboard Stats Loader
    function loadDashboardStats() {
        fetch("/api/stats")
        .then(res => res.json())
        .then(data => {
            document.getElementById("stat-users").textContent = data.total_users;
            document.getElementById("stat-verifications").textContent = data.total_verifications;
            document.getElementById("stat-genuine").textContent = data.genuine_count;
            document.getElementById("stat-forged").textContent = data.forged_count;
            document.getElementById("avg-confidence-text").textContent = `${data.avg_confidence}%`;
        })
        .catch(err => console.error("Error loading dashboard stats:", err));
    }

    function getRiskBadgeHtml(riskLevel) {
        if (riskLevel === "Low Risk") {
            return `<span class="badge-risk badge-low-risk" style="font-size:0.7rem; padding:0.2rem 0.6rem;"><i class="fa-solid fa-shield-check me-1"></i> Low Risk</span>`;
        } else if (riskLevel === "Medium Risk") {
            return `<span class="badge-risk badge-medium-risk" style="font-size:0.7rem; padding:0.2rem 0.6rem;"><i class="fa-solid fa-triangle-exclamation me-1"></i> Medium Risk</span>`;
        } else {
            return `<span class="badge-risk badge-high-risk" style="font-size:0.7rem; padding:0.2rem 0.6rem;"><i class="fa-solid fa-circle-xmark me-1"></i> High Risk</span>`;
        }
    }

    function getStatusBadgeHtml(status) {
        let badgeClass = "genuine";
        if (status === "Suspicious") badgeClass = "suspicious";
        else if (status === "Forged") badgeClass = "forged";
        return `<span class="badge-glass ${badgeClass}"><span class="indicator-dot"></span>${status}</span>`;
    }

    function loadRecentVerifications() {
        fetch("/api/history")
        .then(res => res.json())
        .then(history => {
            const list = document.getElementById("recent-verifications-list");
            const emptyState = document.getElementById("empty-history-dashboard");
            list.innerHTML = "";
            
            if (history.length === 0) {
                emptyState.classList.remove("d-none");
                return;
            }
            emptyState.classList.add("d-none");

            // Display top 5 in dashboard recent activity
            history.slice(0, 5).forEach(item => {
                const tr = document.createElement("tr");
                const dt = new Date(item.created_at + "Z");
                
                const sim = item.similarity_score !== undefined ? item.similarity_score : item.confidence;
                const risk = item.risk_score !== undefined ? item.risk_score : (100.0 - sim).toFixed(1);
                const rLevel = item.risk_level || (sim >= 80 ? "Low Risk" : (sim >= 50 ? "Medium Risk" : "High Risk"));
                
                tr.innerHTML = `
                    <td><strong>${item.user_name}</strong></td>
                    <td class="text-secondary">${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
                    <td><strong class="text-white">${sim}%</strong></td>
                    <td><span class="${rLevel === 'Low Risk' ? 'text-success' : (rLevel === 'Medium Risk' ? 'text-warning' : 'text-danger')} fw-bold">${risk}%</span></td>
                    <td>${getRiskBadgeHtml(rLevel)}</td>
                    <td>${getStatusBadgeHtml(item.status)}</td>
                `;
                list.appendChild(tr);
            });
        })
        .catch(err => console.error("Error loading recent verifications:", err));
    }

    // 7. History Logs Loader
    function loadHistoryLogs() {
        fetch("/api/history")
        .then(res => res.json())
        .then(history => {
            const list = document.getElementById("history-logs-list");
            const emptyState = document.getElementById("empty-history-logs");
            list.innerHTML = "";
            
            if (history.length === 0) {
                emptyState.classList.remove("d-none");
                return;
            }
            emptyState.classList.add("d-none");

            history.forEach(item => {
                const tr = document.createElement("tr");
                const dt = new Date(item.created_at + "Z");
                
                const sim = item.similarity_score !== undefined ? item.similarity_score : item.confidence;
                const risk = item.risk_score !== undefined ? item.risk_score : (100.0 - sim).toFixed(1);
                const rLevel = item.risk_level || (sim >= 80 ? "Low Risk" : (sim >= 50 ? "Medium Risk" : "High Risk"));
                
                tr.innerHTML = `
                    <td class="text-secondary">${dt.toLocaleString()}</td>
                    <td><strong>${item.user_name}</strong></td>
                    <td>
                        <a href="${item.reference_image}" target="_blank" class="text-decoration-none">
                            <i class="fa-solid fa-image me-1"></i> Reference
                        </a>
                    </td>
                    <td>
                        <a href="${item.query_image}" target="_blank" class="text-decoration-none">
                            <i class="fa-solid fa-image me-1"></i> Query File
                        </a>
                    </td>
                    <td><strong class="text-white">${sim}%</strong></td>
                    <td><span class="${rLevel === 'Low Risk' ? 'text-success' : (rLevel === 'Medium Risk' ? 'text-warning' : 'text-danger')} fw-bold">${risk}%</span></td>
                    <td>${getRiskBadgeHtml(rLevel)}</td>
                    <td>${getStatusBadgeHtml(item.status)}</td>
                `;
                list.appendChild(tr);
            });
        })
        .catch(err => console.error("Error loading history logs:", err));
    }

    // View all history button shortcut
    const viewAllHistoryBtn = document.getElementById("btn-view-all-history");
    if (viewAllHistoryBtn) {
        viewAllHistoryBtn.addEventListener("click", () => {
            document.querySelector('[data-tab="history-tab"]').click();
        });
    }

    // 8. Toast Notification Utility
    function showToast(message, type = "success") {
        const toastEl = document.getElementById("live-toast");
        const msgEl = document.getElementById("toast-message");
        
        msgEl.textContent = message;
        
        // Remove old background classes
        toastEl.className = "toast glass-toast align-items-center border-0 text-white";
        
        if (type === "success") {
            toastEl.style.borderColor = "var(--success)";
            toastEl.style.boxShadow = "0 5px 25px rgba(16, 185, 129, 0.15)";
        } else {
            toastEl.style.borderColor = "var(--danger)";
            toastEl.style.boxShadow = "0 5px 25px rgba(239, 68, 68, 0.15)";
        }
        
        const toast = new bootstrap.Toast(toastEl);
        toast.show();
    }

    // Initial Dashboard Load
    loadDashboardStats();
    loadRecentVerifications();
    loadUsersList();
});
