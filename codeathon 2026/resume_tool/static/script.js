document.addEventListener('DOMContentLoaded', () => {
    const roleSelect = document.getElementById('role-select');
    const analyzeBtn = document.getElementById('analyze-btn');
    const resumeText = document.getElementById('resume-text');
    const resultSection = document.getElementById('result-section');
    const placeholderContent = document.querySelector('.placeholder-content');
    const analysisContent = document.querySelector('.analysis-content');
    const scoreValue = document.getElementById('score-value');
    const matchedContainer = document.getElementById('matched-keywords');
    const missingContainer = document.getElementById('missing-keywords');
    const progressCircle = document.querySelector('.progress-ring__circle');

    // New Elements
    const pdfUpload = document.getElementById('pdf-upload');
    const fileNameSpan = document.getElementById('file-name');

    const radius = progressCircle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;

    progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    progressCircle.style.strokeDashoffset = circumference;

    function setProgress(percent) {
        const offset = circumference - (percent / 100) * circumference;
        progressCircle.style.strokeDashoffset = offset;
    }

    // Fetch Roles
    fetch('/api/roles')
        .then(res => res.json())
        .then(roles => {
            roleSelect.innerHTML = '<option value="" disabled selected>Select Job Role</option>';
            roles.forEach(role => {
                const option = document.createElement('option');
                option.value = role.id;
                option.textContent = role.title;
                roleSelect.appendChild(option);
            });
        })
        .catch(err => {
            console.error('Error fetching roles:', err);
            roleSelect.innerHTML = '<option disabled>Error loading roles</option>';
        });

    // File Upload Handler
    if (pdfUpload) {
        pdfUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            fileNameSpan.textContent = file.name;

            // Disable analyze button while processing
            analyzeBtn.disabled = true;
            analyzeBtn.innerText = "Extracting Text...";

            const formData = new FormData();
            formData.append('resume_file', file);

            fetch('/api/extract_pdf', {
                method: 'POST',
                body: formData
            })
                .then(res => res.json())
                .then(data => {
                    if (data.error) {
                        alert(data.error);
                        fileNameSpan.textContent = "Error extracting text";
                    } else {
                        resumeText.value = data.text;
                    }
                })
                .catch(err => {
                    console.error('Error extracting PDF:', err);
                    alert('Failed to extract text from PDF.');
                })
                .finally(() => {
                    analyzeBtn.disabled = false;
                    analyzeBtn.innerText = "Analyze Resume";
                });
        });
    }

    analyzeBtn.addEventListener('click', () => {
        const text = resumeText.value;
        const roleId = roleSelect.value;

        if (!roleId) {
            alert('Please select a job role.');
            return;
        }

        if (!text.trim()) {
            alert('Please paste your resume text or upload a PDF.');
            return;
        }

        // Loading State
        analyzeBtn.textContent = 'Analyzing...';
        analyzeBtn.disabled = true;

        fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                resume_text: text,
                role_id: roleId
            })
        })
            .then(res => res.json())
            .then(data => {
                if (data.error) {
                    alert(data.error);
                    return;
                }
                displayResults(data);
            })
            .catch(err => {
                console.error('Error:', err);
                alert('An error occurred during analysis.');
            })
            .finally(() => {
                analyzeBtn.textContent = 'Analyze Resume';
                analyzeBtn.disabled = false;
            });
    });

    function displayResults(data) {
        placeholderContent.classList.add('hidden');
        analysisContent.classList.remove('hidden');

        // Reset first to trigger animation
        matchedContainer.innerHTML = '';
        missingContainer.innerHTML = '';
        setProgress(0);
        scoreValue.innerText = '0';

        // Animate Score
        setTimeout(() => {
            setProgress(data.score);
            let currentScore = 0;
            const interval = setInterval(() => {
                if (currentScore >= data.score) {
                    clearInterval(interval);
                    scoreValue.innerText = data.score;
                } else {
                    currentScore++;
                    scoreValue.innerText = currentScore;
                }
            }, 20); // Speed of number counter
        }, 100);

        // Populate Keywords
        if (data.matched_keywords.length > 0) {
            data.matched_keywords.forEach(kw => {
                const tag = document.createElement('span');
                tag.className = 'tag';
                tag.textContent = kw;
                matchedContainer.appendChild(tag);
            });
        } else {
            matchedContainer.innerHTML = '<span style="color:var(--text-muted); font-style:italic;">No matches found</span>';
        }

        if (data.missing_keywords.length > 0) {
            data.missing_keywords.forEach(kw => {
                const tag = document.createElement('span');
                tag.className = 'tag';
                tag.textContent = kw;
                missingContainer.appendChild(tag);
            });
        } else {
            missingContainer.innerHTML = '<span style="color:var(--success); font-style:italic;">Perfect match!</span>';
        }
    }
});
