// Report Page JavaScript
document.addEventListener('DOMContentLoaded', function() {
    const loginScreen = document.getElementById('loginScreen');
    const reportScreen = document.getElementById('reportScreen');
    const loginForm = document.getElementById('loginForm');
    const reportForm = document.getElementById('reportForm');
    const logoutBtn = document.getElementById('logoutBtn');
    const passwordToggle = document.getElementById('passwordToggle');
    const passwordInput = document.getElementById('password');
    const shareWhatsAppBtn = document.getElementById('shareWhatsAppBtn');
    const successMessage = document.getElementById('successMessage');
    
    let currentUser = '';
    
    // Password toggle
    if (passwordToggle) {
        passwordToggle.addEventListener('click', function() {
            const eyeOpen = this.querySelector('.eye-open');
            const eyeClosed = this.querySelector('.eye-closed');
            
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                eyeOpen.style.display = 'none';
                eyeClosed.style.display = 'block';
            } else {
                passwordInput.type = 'password';
                eyeOpen.style.display = 'block';
                eyeClosed.style.display = 'none';
            }
        });
    }
    
    // Login form handler
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            const loginError = document.getElementById('loginError');
            
            // Simple authentication (in production, use proper backend authentication)
            if (username === 'Hila' && password === '123456') {
                currentUser = username;
                loginScreen.style.display = 'none';
                reportScreen.style.display = 'block';
                document.getElementById('loggedUser').textContent = username;
                
                // Set current date
                const today = new Date();
                const dateStr = today.toLocaleDateString('he-IL');
                document.getElementById('reportDate').value = dateStr;
            } else {
                loginError.textContent = 'שם משתמש או סיסמה שגויים';
                loginError.classList.add('show');
            }
        });
    }
    
    // Logout handler
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            reportScreen.style.display = 'none';
            loginScreen.style.display = 'flex';
            currentUser = '';
            reportForm.reset();
            document.getElementById('username').value = '';
            document.getElementById('password').value = '';
        });
    }
    
    // Report form handler - Generate PDF
    if (reportForm) {
        reportForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const formData = getFormData();
            
            if (!formData.kindergartenName || !formData.instructorName) {
                alert('נא למלא את כל השדות החובה');
                return;
            }
            
            await generatePDF(formData);
        });
    }
    
    // Share to WhatsApp
    if (shareWhatsAppBtn) {
        shareWhatsAppBtn.addEventListener('click', async function() {
            const formData = getFormData();
            
            if (!formData.kindergartenName) {
                alert('נא למלא את שם המעון');
                return;
            }
            
            // Generate PDF first
            await generatePDF(formData, true);
        });
    }
    
    // Get form data
    function getFormData() {
        const form = document.getElementById('reportForm');
        const formData = {};
        
        const inputs = form.querySelectorAll('input, textarea');
        inputs.forEach(input => {
            if (input.name) {
                formData[input.name] = input.value;
            }
        });
        
        return formData;
    }
    
    // Show share instructions modal
    function showShareInstructions(message, fileName) {
        // Create modal
        const modal = document.createElement('div');
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            padding: 20px;
        `;
        
        const modalContent = document.createElement('div');
        modalContent.style.cssText = `
            background: white;
            padding: 30px;
            border-radius: 12px;
            max-width: 500px;
            width: 100%;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
            direction: rtl;
            text-align: right;
        `;
        
        modalContent.innerHTML = `
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="font-size: 48px; margin-bottom: 10px;">✅</div>
                <h2 style="color: #1e40af; margin: 0 0 10px 0;">הקובץ הורד בהצלחה!</h2>
                <p style="color: #64748b; margin: 0;">עכשיו בואי נשתף אותו בוואטסאפ</p>
            </div>
            
            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px; border-right: 4px solid #10b981;">
                <h3 style="color: #059669; margin: 0 0 15px 0; font-size: 16px;">📋 שלבים לשיתוף:</h3>
                <ol style="margin: 0; padding-right: 20px; line-height: 1.8;">
                    <li><strong>פתחי את וואטסאפ</strong> (לחצי על הכפתור למטה)</li>
                    <li><strong>בחרי איש קשר</strong> או קבוצה</li>
                    <li><strong>לחצי על כפתור הצירוף</strong> (📎)</li>
                    <li><strong>בחרי "מסמך" או "קובץ"</strong></li>
                    <li><strong>מצאי את הקובץ:</strong><br>
                        <code style="background: white; padding: 4px 8px; border-radius: 4px; display: inline-block; margin-top: 5px; font-size: 12px; color: #1e40af;">${fileName}</code>
                    </li>
                    <li><strong>העתיקי את ההודעה</strong> (לחצי על הכפתור למטה)</li>
                    <li><strong>שלחי!</strong> 🎉</li>
                </ol>
            </div>
            
            <div style="background: #fffbeb; padding: 15px; border-radius: 8px; margin-bottom: 20px; border-right: 4px solid #f59e0b;">
                <h4 style="color: #92400e; margin: 0 0 10px 0; font-size: 14px;">💬 ההודעה להעתקה:</h4>
                <div id="messageText" style="background: white; padding: 12px; border-radius: 6px; font-size: 13px; line-height: 1.6; white-space: pre-wrap; color: #1f2937; border: 1px solid #fde68a;">${message}</div>
            </div>
            
            <div style="display: flex; gap: 10px; flex-direction: column;">
                <button id="copyMessageBtn" style="background: #f59e0b; color: white; border: none; padding: 12px 20px; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: bold; display: flex; align-items: center; justify-content: center; gap: 8px;">
                    <span>📋</span>
                    <span>העתק את ההודעה</span>
                </button>
                <button id="openWhatsAppBtn" style="background: #10b981; color: white; border: none; padding: 12px 20px; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: bold; display: flex; align-items: center; justify-content: center; gap: 8px;">
                    <span>💬</span>
                    <span>פתח וואטסאפ</span>
                </button>
                <button id="closeModalBtn" style="background: #64748b; color: white; border: none; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-size: 14px;">
                    סגור
                </button>
            </div>
        `;
        
        modal.appendChild(modalContent);
        document.body.appendChild(modal);
        
        // Copy message button
        document.getElementById('copyMessageBtn').addEventListener('click', function() {
            const messageText = document.getElementById('messageText').textContent;
            navigator.clipboard.writeText(messageText).then(() => {
                this.innerHTML = '<span>✅</span><span>הועתק!</span>';
                this.style.background = '#059669';
                setTimeout(() => {
                    this.innerHTML = '<span>📋</span><span>העתק את ההודעה</span>';
                    this.style.background = '#f59e0b';
                }, 2000);
            });
        });
        
        // Open WhatsApp button
        document.getElementById('openWhatsAppBtn').addEventListener('click', function() {
            window.open('https://wa.me/', '_blank');
        });
        
        // Close modal
        document.getElementById('closeModalBtn').addEventListener('click', function() {
            document.body.removeChild(modal);
        });
        
        // Close on background click
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });
    }
    
    // Generate PDF with Hebrew support using html2canvas
    async function generatePDF(formData, forSharing = false) {
        try {
            // Create a hidden div with the report content
            const reportDiv = document.createElement('div');
            reportDiv.style.cssText = `
                position: absolute;
                left: -9999px;
                top: 0;
                width: 800px;
                background: white;
                padding: 40px;
                font-family: 'Arial', 'Helvetica', sans-serif;
                direction: rtl;
                text-align: right;
            `;
            
            // Escape HTML to prevent XSS and handle special characters
            const escapeHtml = (text) => {
                if (!text) return '';
                const div = document.createElement('div');
                div.textContent = text;
                return div.innerHTML;
            };
            
            // Build HTML content with proper Hebrew encoding
            reportDiv.innerHTML = `
                <div style="text-align: center; margin-bottom: 30px;">
                    <h1 style="font-size: 28px; font-weight: bold; margin-bottom: 10px; color: #1e40af;">דוח הדרכה במעון</h1>
                    <p style="font-size: 16px; color: #666; font-weight: 500;">איגוד המדריכות החינוכיות בישראל</p>
                </div>
                
                <div style="margin-bottom: 25px; font-size: 14px; line-height: 1.8; background: #f8fafc; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0;">
                    <p style="margin: 8px 0;"><strong style="color: #1e40af;">שם המעון:</strong> ${escapeHtml(formData.kindergartenName)}</p>
                    <p style="margin: 8px 0;"><strong style="color: #1e40af;">סמל מעון:</strong> ${escapeHtml(formData.kindergartenSymbol)}</p>
                    <p style="margin: 8px 0;"><strong style="color: #1e40af;">רשות:</strong> ${escapeHtml(formData.authority)}</p>
                    <p style="margin: 8px 0;"><strong style="color: #1e40af;">תאריך:</strong> ${escapeHtml(formData.reportDate)}</p>
                    <p style="margin: 8px 0;"><strong style="color: #1e40af;">שם המדריכה:</strong> ${escapeHtml(formData.instructorName)}</p>
                </div>
                
                <table style="width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <thead>
                        <tr style="background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: white;">
                            <th style="border: 1px solid #cbd5e1; padding: 12px; text-align: center; font-weight: bold;">כיתות / סוג ההדרכה</th>
                            <th style="border: 1px solid #cbd5e1; padding: 12px; text-align: center; font-weight: bold;">הדרכה תוך כדי עבודה</th>
                            <th style="border: 1px solid #cbd5e1; padding: 12px; text-align: center; font-weight: bold;">הדרכה רפלקטיבית</th>
                            <th style="border: 1px solid #cbd5e1; padding: 12px; text-align: center; font-weight: bold;">משימות אופרטיביות</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr style="background: #f3e8ff;">
                            <td style="border: 1px solid #cbd5e1; padding: 10px; font-weight: bold; color: #7c3aed;">מנהלת</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.managerDuringWork)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.managerReflective)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.managerOperational)}</td>
                        </tr>
                        <tr style="background: #dbeafe;">
                            <td style="border: 1px solid #cbd5e1; padding: 10px;">
                                <div style="font-weight: bold; color: #1e40af; margin-bottom: 4px;">תינוקות</div>
                                <div style="font-size: 11px; color: #64748b; font-style: italic;">${escapeHtml(formData.infantsStaff)}</div>
                            </td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.infantsDuringWork)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.infantsReflective)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.infantsOperational)}</td>
                        </tr>
                        <tr style="background: #d1fae5;">
                            <td style="border: 1px solid #cbd5e1; padding: 10px;">
                                <div style="font-weight: bold; color: #059669; margin-bottom: 4px;">פעוטות</div>
                                <div style="font-size: 11px; color: #64748b; font-style: italic;">${escapeHtml(formData.toddlersStaff)}</div>
                            </td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.toddlersDuringWork)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.toddlersReflective)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.toddlersOperational)}</td>
                        </tr>
                        <tr style="background: #fef3c7;">
                            <td style="border: 1px solid #cbd5e1; padding: 10px;">
                                <div style="font-weight: bold; color: #d97706; margin-bottom: 4px;">בוגרים</div>
                                <div style="font-size: 11px; color: #64748b; font-style: italic;">${escapeHtml(formData.oldersStaff)}</div>
                            </td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.oldersDuringWork)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.oldersReflective)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.oldersOperational)}</td>
                        </tr>
                        <tr style="background: #fce7f3;">
                            <td style="border: 1px solid #cbd5e1; padding: 10px;">
                                <div style="font-weight: bold; color: #db2777; margin-bottom: 4px;">מעורבת</div>
                                <div style="font-size: 11px; color: #64748b; font-style: italic;">${escapeHtml(formData.mixedStaff)}</div>
                            </td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.mixedDuringWork)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.mixedReflective)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 10px; white-space: pre-wrap;">${escapeHtml(formData.mixedOperational)}</td>
                        </tr>
                    </tbody>
                </table>
                
                ${formData.notes ? `
                <div style="margin-top: 25px; background: #fffbeb; padding: 20px; border-radius: 8px; border-right: 4px solid #f59e0b;">
                    <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 12px; color: #92400e;">הערות/דגשים לביקור הבא:</h3>
                    <p style="font-size: 13px; line-height: 1.8; white-space: pre-wrap; color: #451a03;">${escapeHtml(formData.notes)}</p>
                </div>
                ` : ''}
                
                <div style="margin-top: 40px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 20px;">
                    <p>תאריך יצירה: ${new Date().toLocaleDateString('he-IL', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                    <p style="margin-top: 4px;">נוצר באמצעות מערכת איגוד המדריכות החינוכיות</p>
                </div>
            `;
            
            document.body.appendChild(reportDiv);
            
            // Use html2canvas to convert to image, then to PDF with high quality
            html2canvas(reportDiv, {
                scale: 3, // Increased scale for better quality
                useCORS: true,
                allowTaint: false,
                backgroundColor: '#ffffff',
                logging: false,
                letterRendering: true,
                windowWidth: 800,
                windowHeight: reportDiv.scrollHeight
            }).then(async canvas => {
                document.body.removeChild(reportDiv);
                
                // Check if jsPDF is loaded
                if (!window.jspdf || !window.jspdf.jsPDF) {
                    throw new Error('jsPDF library not loaded properly');
                }
                
                const { jsPDF } = window.jspdf;
                const imgData = canvas.toDataURL('image/jpeg', 1.0); // Use JPEG with max quality
                
                const pdf = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: 'a4',
                    compress: true
                });
                
                const imgWidth = 210; // A4 width in mm
                const pageHeight = 297; // A4 height in mm
                const imgHeight = (canvas.height * imgWidth) / canvas.width;
                let heightLeft = imgHeight;
                let position = 0;
                
                // Add first page
                pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
                heightLeft -= pageHeight;
                
                // Add additional pages if needed
                while (heightLeft >= 0) {
                    position = heightLeft - imgHeight;
                    pdf.addPage();
                    pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
                    heightLeft -= pageHeight;
                }
                
                // Generate filename with proper Hebrew encoding
                // Format: KindergartenName_DD-MM-YYYY.pdf
                const formatDateForFilename = (dateStr) => {
                    // Try to parse the date (supports dd/mm/yyyy, dd.mm.yyyy, dd-mm-yyyy)
                    const parts = dateStr.split(/[\/\.\-]/);
                    if (parts.length >= 3) {
                        const day = parts[0].padStart(2, '0');
                        const month = parts[1].padStart(2, '0');
                        const year = parts[2].length === 2 ? '20' + parts[2] : parts[2];
                        return `${day}-${month}-${year}`;
                    } else if (parts.length === 2) {
                        const day = parts[0].padStart(2, '0');
                        const month = parts[1].padStart(2, '0');
                        return `${day}-${month}-${new Date().getFullYear()}`;
                    }
                    return dateStr.replace(/[\/\.]/g, '-');
                };
                
                const formattedDate = formData.reportDate ? formatDateForFilename(formData.reportDate) : new Date().toLocaleDateString('he-IL').replace(/\//g, '-');
                const fileName = `${formData.kindergartenName || 'מעון'}_${formattedDate}.pdf`;
                
                if (forSharing) {
                    // Get month name in Hebrew from the report date
                    const getHebrewMonth = (dateStr) => {
                        const months = {
                            '01': 'ינואר', '02': 'פברואר', '03': 'מרץ', '04': 'אפריל',
                            '05': 'מאי', '06': 'יוני', '07': 'יולי', '08': 'אוגוסט',
                            '09': 'ספטמבר', '10': 'אוקטובר', '11': 'נובמבר', '12': 'דצמבר'
                        };
                        
                        // Try to parse the date (supports dd/mm/yyyy, dd.mm.yyyy, dd-mm-yyyy)
                        const parts = dateStr.split(/[\/\.\-]/);
                        if (parts.length >= 2) {
                            const month = parts[1].padStart(2, '0');
                            return months[month] || '';
                        }
                        return '';
                    };
                    
                    const monthName = getHebrewMonth(formData.reportDate);
                    const monthText = monthName ? `עבור חודש ${monthName}` : '';
                    
                    const text = `שלום,
מצ"ב דו"ח למעון ${formData.kindergartenName} ${monthText}.

בברכה ובתודה מראש`;
                    
                    // Convert PDF to Blob for sharing
                    const pdfBlob = pdf.output('blob');
                    
                    // Try Web Share API first (works on mobile with file attachment)
                    if (navigator.share && navigator.canShare) {
                        const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
                        
                        // Check if we can share files
                        if (navigator.canShare({ files: [file] })) {
                            try {
                                // Share only the file (text doesn't work with files in most apps)
                                await navigator.share({
                                    title: text.split('\n')[0], // First line as title
                                    files: [file]
                                });
                                
                                // After sharing, show a reminder to add the message
                                setTimeout(() => {
                                    alert(`✅ הקובץ שותף!\n\n💬 אל תשכח להוסיף את ההודעה:\n\n${text}`);
                                }, 1000);
                                return; // Success - exit here
                            } catch (err) {
                                // User cancelled or error - fall through to download method
                                console.log('Share cancelled or failed:', err);
                            }
                        }
                    }
                    
                    // Fallback: Download PDF and show instructions with message
                    pdf.save(fileName);
                    
                    // Show instructions modal with the message
                    showShareInstructions(text, fileName);
                } else {
                    pdf.save(fileName);
                    successMessage.style.display = 'flex';
                    setTimeout(() => {
                        successMessage.style.display = 'none';
                    }, 3000);
                }
            }).catch(error => {
                console.error('Error generating PDF:', error);
                alert('אירעה שגיאה ביצירת ה-PDF: ' + error.message);
                if (document.body.contains(reportDiv)) {
                    document.body.removeChild(reportDiv);
                }
            });
        } catch (error) {
            console.error('Error generating PDF:', error);
            alert('אירעה שגיאה ביצירת ה-PDF: ' + error.message);
        }
    }
});
