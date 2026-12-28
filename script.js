        // --- 2. Firebase Config ---
        const firebaseConfig = {
            apiKey: "AIzaSyBDr_ANRX57trE7_1pkH2BaOeQsG0B-3LI",
            authDomain: "student-management-syste-6a036.firebaseapp.com",
            projectId: "student-management-syste-6a036",
            storageBucket: "student-management-syste-6a036.firebasestorage.app",
            messagingSenderId: "198959369817",
            appId: "1:198959369817:web:f24dfd15b9d3d897d9eb48"
        };
        const app = firebase.initializeApp(firebaseConfig);
        const db = firebase.firestore();

        // --- 3. ENABLE OFFLINE PERSISTENCE (Fast & Offline) ---
        // 🟢 স্টুডেন্ট পোর্টাল সহ পুরো অ্যাপে অফলাইন সাপোর্ট চালু করা হলো
        db.enablePersistence({ synchronizeTabs: true }).catch((err) => console.log("Offline Persistence Error:", err));

        const COLLECTION_NAME = 'music_classes';
        let DOC_ID = 'main_data';

        // --- 4. Optimized Database Functions ---
        async function openDB() { return true; }

        async function dbGet(key) {
            try {
                const docRef = db.collection(COLLECTION_NAME).doc(DOC_ID);
                const doc = await docRef.get(); 
                if (doc.exists) {
                    const data = doc.data();
                    return data[key] !== undefined ? data[key] : null;
                }
                return null;
            } catch (error) {
                console.log("Offline mode: Reading from cache...");
                return null;
            }
        }

        async function dbDelete(key) {
            try {
                const docRef = db.collection(COLLECTION_NAME).doc(DOC_ID);
                await docRef.update({ [key]: firebase.firestore.FieldValue.delete() });
            } catch (error) { console.error("Delete Error:", error); }
        }

        async function dbClear() {
            try { await db.collection(COLLECTION_NAME).doc(DOC_ID).delete(); }
            catch (error) { console.error("Clear Error:", error); }
        }

        // --- 5. Data Migration (One time) ---
        async function syncOldDataToFirebase() {
            const docRef = db.collection(COLLECTION_NAME).doc(DOC_ID);
            const doc = await docRef.get();
            
            if (doc.exists) {
                console.log("Online data found. Skip migration.");
                return;
            }

            const lsPin = localStorage.getItem('app_pin');
            if (lsPin) {
                Swal.fire({ title: 'Syncing...', text: 'Uploading local data...', didOpen: () => Swal.showLoading() });
                
                const dataToUpload = {};
                if(localStorage.getItem('app_pin')) dataToUpload['app_pin'] = localStorage.getItem('app_pin');
                if(localStorage.getItem('students')) dataToUpload['students'] = JSON.parse(localStorage.getItem('students'));
                if(localStorage.getItem('attendance')) dataToUpload['attendance'] = JSON.parse(localStorage.getItem('attendance'));
                if(localStorage.getItem('fees')) dataToUpload['fees'] = JSON.parse(localStorage.getItem('fees'));
                if(localStorage.getItem('studentSerialCounter')) dataToUpload['studentSerialCounter'] = localStorage.getItem('studentSerialCounter');
                if(localStorage.getItem('instituteLogo')) dataToUpload['instituteLogo'] = localStorage.getItem('instituteLogo');
                if(localStorage.getItem('authorizedSignature')) dataToUpload['authorizedSignature'] = localStorage.getItem('authorizedSignature');

                await docRef.set(dataToUpload, { merge: true });
                Swal.fire('Success', 'Data synced!', 'success');
            } else {
                await dbSet('app_pin', '1234');
            }
        }

// 🟢 Past Inactive Periods Calculation (Single Summary Box & Clickable)
function getPastInactivePeriodsHtml(student) {
    if (!student.status || !student.status.history || student.status.history.length === 0) return '';

    const historyAsc = [...student.status.history].sort((a, b) => new Date(a.date) - new Date(b.date));
    let currentInactiveStart = null;
    let inactivePeriods = [];
    const today = new Date();
    today.setHours(0,0,0,0);
    const joinDate = new Date(student.joining_date);
    joinDate.setHours(0,0,0,0);

    // সব ইনঅ্যাক্টিভ পিরিয়ড বের করা হচ্ছে
    for (let i = 0; i < historyAsc.length; i++) {
        let hDate = new Date(historyAsc[i].date);
        hDate.setHours(0,0,0,0);
        if (hDate < joinDate) hDate = new Date(joinDate);

        if (historyAsc[i].status === 'Inactive' && !currentInactiveStart) {
            currentInactiveStart = hDate > today ? today : hDate;
        } else if (historyAsc[i].status === 'Active' && currentInactiveStart) {
            let endD = hDate > today ? today : hDate;
            if (endD >= currentInactiveStart) {
                inactivePeriods.push({ start: currentInactiveStart, end: endD });
            }
            currentInactiveStart = null;
        }
    }
    
    // বর্তমানে ইনঅ্যাক্টিভ থাকলে সেটাও যোগ হবে
    if (currentInactiveStart && currentInactiveStart <= today) {
        inactivePeriods.push({ start: currentInactiveStart, end: today });
    }

    // মোট ইনঅ্যাক্টিভ দিন কাউন্ট
    let totalInactiveDays = 0;
    inactivePeriods.forEach(p => {
        totalInactiveDays += Math.floor((p.end - p.start) / (1000 * 60 * 60 * 24));
    });

    if (totalInactiveDays <= 0) return '';

    // Year, Month, Day কনভার্সন
    let y = Math.floor(totalInactiveDays / 365);
    let m = Math.floor((totalInactiveDays % 365) / 30);
    let d = Math.floor((totalInactiveDays % 365) % 30);

    let dur = [];
    if (y > 0) dur.push(y + (y === 1 ? ' Yr' : ' Yrs'));
    if (m > 0) dur.push(m + (m === 1 ? ' Mth' : ' Mths'));
    if (d > 0) dur.push(d + (d === 1 ? ' Day' : ' Days'));
    if (dur.length === 0) dur.push('0 Days');

    // 🟢 নতুন ক্লিকেবল (Clickable) ডিজাইন
    return `
        <div onclick="window.showInactivePeriodsDetails(${student.id})" title="Click to view details" style="margin-top: 12px; cursor: pointer; background: var(--bg-card); border: 1px solid var(--border-color); padding: 12px 15px; border-radius: 10px; border-left: 4px solid var(--danger); box-shadow: 0 2px 4px rgba(0,0,0,0.03); display: flex; justify-content: space-between; align-items: center; transition: background 0.2s;">
            <div>
                <div style="color: var(--danger); font-weight: 800; font-size: 13px; margin-bottom: 4px;"><i class="fas fa-user-slash"></i> Total Inactive</div>
                <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">${dur.join(', ')} <span style="color: var(--danger); font-size: 12px;">(${totalInactiveDays} Days)</span></div>
            </div>
            <div style="background: rgba(239, 68, 68, 0.1); width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: var(--danger);">
                <i class="fas fa-chevron-right" style="font-size: 12px;"></i>
            </div>
        </div>`;
}
        // --- 6. App Logic & Initialization ---
        
        // 🟢 Auto Update & Force Reload Logic
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./serviceWorker.js').then((registration) => {
                    registration.onupdatefound = () => {
                        const installingWorker = registration.installing;
                        installingWorker.onstatechange = () => {
                            if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                // 🟢 নতুন আপডেট পাওয়া গেলে অ্যাপ নিজে থেকে রিফ্রেশ হয়ে যাবে
                                console.log('New update available. Force reloading...');
                                setTimeout(() => {
                                    window.location.reload(true);
                                }, 1000);
                            }
                        };
                    };
                }).catch(console.error);
            });
        }
        
        let lastCheckedDate = new Date().toDateString();

        function startClock() {
            setInterval(() => {
                const now = new Date();
                const options = { 
                    weekday: 'short',
                    day: 'numeric',  
                    month: 'short',  
                    year: 'numeric', 
                    hour: '2-digit', 
                    minute: '2-digit', 
                    second: '2-digit', 
                    hour12: true 
                };

                document.getElementById('liveClock').textContent = now.toLocaleString('en-IN', options);

                if (now.toDateString() !== lastCheckedDate) {
                    lastCheckedDate = now.toDateString();
                    document.getElementById('attendanceDate').valueAsDate = now;
                    renderAttendance();
                }
            }, 1000);
        }

        const auth = firebase.auth();

// 🟢 নতুন ফাংশন: স্টুডেন্ট পোর্টাল থেকে সঠিকভাবে লগআউট করার জন্য
window.studentPortalLogout = function(sId) {
    localStorage.removeItem('verified_student_' + sId);
    // saved_student_id এবং saved_manager_id মুছব না, যাতে শর্টকাট মনে রাখে এটি স্টুডেন্ট পোর্টাল
    window.location.reload(); // পেজটি রিলোড করবে, ফলে স্টুডেন্ট লগইন পপআপ আসবে
};

document.addEventListener('DOMContentLoaded', async () => {
    loadTheme();

    const urlParams = new URLSearchParams(window.location.search);
    let studentViewId = urlParams.get('student');
    let managerUid = urlParams.get('manager');

    // --- 🟢 Chrome Shortcut Fix শুরু ---
    if (!studentViewId || !managerUid) {
        const savedStudent = localStorage.getItem('saved_student_id');
        const savedManager = localStorage.getItem('saved_manager_id');
        // ব্রাউজারের মেমোরিতে স্টুডেন্ট আইডি থাকলে রিলোড না করে সরাসরি ভেরিয়েবলে সেট করা হলো
        if (savedStudent && savedManager) {
            studentViewId = savedStudent;
            managerUid = savedManager;
            // URL-টি সাইলেন্টলি আপডেট করা হলো যাতে পেজ রিলোড না নেয়
            window.history.replaceState(null, '', `?student=${studentViewId}&manager=${managerUid}`);
        }
    } else {
        // প্রথমবার লিংকে ক্লিক করলে ডেটা সেভ করে রাখবে
        localStorage.setItem('saved_student_id', studentViewId);
        localStorage.setItem('saved_manager_id', managerUid);
    }
    // --- 🟢 Chrome Shortcut Fix শেষ ---

    if (studentViewId && managerUid) {
    // 🟢 Manager-এর সবকিছু সাথে সাথে রিমুভ করে দেওয়া হচ্ছে যাতে ব্যাকগ্রাউন্ডে কিছু না দেখায়
    document.body.innerHTML = ''; 
    document.body.style.background = '#f8fafc';

                async function renderStudentPortal() {
                    document.body.innerHTML = '<div style="display:flex; height:100vh; align-items:center; justify-content:center; flex-direction:column; background:#f8fafc;"><i class="fas fa-spinner fa-spin fa-3x" style="color:#6366f1; margin-bottom:15px;"></i><h3 style="color:#1e293b; font-family:Poppins;">Loading Portal...</h3></div>';
                    
                    try {
                        const docRef = db.collection('music_classes').doc(managerUid);
                        const currentYear = new Date().getFullYear();
                        
                        // 🟢 MAGIC FIX 1: স্টুডেন্ট পোর্টালে সরাসরি সার্ভার থেকে ডেটা রিফ্রেশ করার কমান্ড
                        const [studentDoc, mainDoc, pLogSnap, attSnap, feeSnap] = await Promise.all([
                            docRef.collection('students').doc(studentViewId).get({ source: 'server' }).catch(() => docRef.collection('students').doc(studentViewId).get()),
                            docRef.get({ source: 'server' }).catch(() => docRef.get()), 
                            docRef.collection('practice_logs').get({ source: 'server' }).catch(() => docRef.collection('practice_logs').get()), 
                            docRef.collection('attendance').get(),
                            docRef.collection('fees').get()
                        ]);

                        if(studentDoc.exists && mainDoc.exists) {
                            const s = studentDoc.data();
                            
                            // 🟢 সব মাসের রেকর্ড একসাথে জোড়া লাগানো হচ্ছে
                            let pLogs = [];
                            if (pLogSnap && !pLogSnap.empty) {
                                pLogSnap.forEach(doc => {
                                    if (doc.data().records) pLogs = pLogs.concat(doc.data().records);
                                });
                            }
                            const legacyLogs = s.practice_log || [];
                            s.combined_practice_logs = [...legacyLogs, ...pLogs.filter(l => String(l.studentId) === String(s.id))];
                            // 🟢 FIX: String কনভার্ট করা হয়েছে যাতে ডাবল না হয়
                            s.combined_practice_logs = s.combined_practice_logs.filter((v,i,a)=>a.findIndex(t=>(String(t.id) === String(v.id)))===i).sort((a,b)=>b.id-a.id);

                            s.practice_log = s.combined_practice_logs;
                            
                            // Calculate Accessory Dues HTML
                            let accessoryDuesHtml = '';
                            if (s.unpaid_accessories && s.unpaid_accessories.length > 0) {
                                const totalAccDue = s.unpaid_accessories.reduce((sum, item) => sum + item.due, 0);
                                const itemsList = s.unpaid_accessories.map(item => item.item).join(', ');
                                
                                accessoryDuesHtml = `
                                <style>@keyframes pulseAccWarning { 0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.4); } 70% { box-shadow: 0 0 0 15px rgba(245, 158, 11, 0); } 100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); } }</style>
                                <div style="background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border-radius:16px; padding:20px; margin-bottom:25px; border: 2px solid #f59e0b; text-align: center; animation: pulseAccWarning 2s infinite;">
                                    <div style="background: #f59e0b; color: white; width: 45px; height: 45px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 22px; margin: 0 auto 10px auto;">
                                        <i class="fas fa-shopping-bag"></i>
                                    </div>
                                    <h4 style="margin:0; color:#b45309; font-size:16px; font-weight: 800; text-transform:uppercase; letter-spacing: 1px;">Accessories Due</h4>
                                    <p style="margin:8px 0; font-size:32px; font-weight:900; color:#d97706;">₹${totalAccDue}</p>
                                    <p style="margin:0; font-size:13px; color:#92400e; font-weight: 600;">Pending for: ${itemsList}</p>
                                </div>`;
                            }
                            
                            const globalData = mainDoc.data();

// 🟢 ম্যাজিক ফিক্স: স্টুডেন্ট পোর্টালে স্টোরের প্রোডাক্ট ডেটা লোড করা হচ্ছে
window.stockInventory = globalData.stockData || [];
window.currentStudentName = s.name; // WhatsApp মেসেজে স্টুডেন্টের নাম পাঠানোর জন্য
                            
                            // 🟢 FIX: Merging proper data from the new sub-collections
                            const globalAtt = globalData.attendance || {};
                            if (attSnap && !attSnap.empty) {
                                attSnap.forEach(doc => {
                                    if(doc.data().records) Object.assign(globalAtt, doc.data().records);
                                });
                            }
                            
                            const globalFees = globalData.fees || {};
                            if (feeSnap && !feeSnap.empty) {
                                feeSnap.forEach(doc => {
                                    if(doc.data().records) Object.assign(globalFees, doc.data().records);
                                });
                            }
                            
                            if (s.allow_profile_view !== false) {
                                
// 🟢 NEW: AI IMAGE EXACT MATCH BADGE GENERATOR
                const generateRoyalBadge = (rank, name, photoUrl, timeMins, scale, onClickAttr) => {
                    let conf = {};
                    if (rank === 1) {
                        conf = { gold1: '#fef08a', gold2: '#b45309', gold3: '#fde047', goldDark: '#78350f', textColor1: '#7f1d1d', textColor2: '#4c1d95', rankText: '1st', placeText: '1ST PLACE', ribbonText: '#4c0519' };
                    } else if (rank === 2) {
                        conf = { gold1: '#f8fafc', gold2: '#475569', gold3: '#e2e8f0', goldDark: '#1e293b', textColor1: '#1e3a8a', textColor2: '#064e3b', rankText: '2nd', placeText: '2ND PLACE', ribbonText: '#0f172a' };
                    } else {
                        conf = { gold1: '#fed7aa', gold2: '#9a3412', gold3: '#fdba74', goldDark: '#451a03', textColor1: '#4c1d95', textColor2: '#7f1d1d', rankText: '3rd', placeText: '3RD PLACE', ribbonText: '#451a03' };
                    }

                    let timeHtml = '';
                    if (timeMins !== undefined && timeMins !== null) {
                        let h = Math.floor(timeMins / 60); let m = timeMins % 60;
                        let timeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;
                        timeHtml = `<div style="font-size: 9px; font-weight: 800; color: var(--text-main); margin-top: 5px; background: var(--bg-input); border-radius: 12px; display: inline-block; padding: 3px 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); border: 1px solid var(--border-color);"><i class="fas fa-clock" style="color: var(--primary);"></i> ${timeStr}</div>`;
                    }

                    let nameHtml = name ? `<div style="font-size: 12px; font-weight: 900; margin-top: 5px; color: var(--text-main); text-transform: uppercase;">${name.split(' ')[0]}</div>` : '';

                    return `
                    <div ${onClickAttr ? `onclick="${onClickAttr}"` : ''} style="position: relative; width: 140px; height: 190px; display: flex; flex-direction: column; align-items: center; transform: ${scale}; transform-origin: top center; cursor: ${onClickAttr ? 'pointer' : 'default'}; margin: 0 auto; transition: transform 0.3s;">
                        
                        <div style="position: absolute; top: 0; left: 35px; width: 18px; height: 60px; background: linear-gradient(90deg, #1e3a8a, #3b82f6, #1e3a8a); transform: rotate(-20deg); z-index: 1; border-left: 1.5px solid ${conf.gold3}; border-right: 1.5px solid ${conf.gold3}; box-shadow: 0 4px 6px rgba(0,0,0,0.3);"></div>
                        <div style="position: absolute; top: 0; right: 35px; width: 18px; height: 60px; background: linear-gradient(90deg, #1e3a8a, #3b82f6, #1e3a8a); transform: rotate(20deg); z-index: 1; border-left: 1.5px solid ${conf.gold3}; border-right: 1.5px solid ${conf.gold3}; box-shadow: 0 4px 6px rgba(0,0,0,0.3);"></div>

                        <div style="position: absolute; top: -5px; left: 50%; transform: translateX(-50%); width: 36px; height: 36px; border-radius: 50%; background: radial-gradient(circle at 30% 30%, ${conf.gold1}, ${conf.gold2}); border: 2px solid ${conf.gold3}; box-shadow: 0 4px 8px rgba(0,0,0,0.5), inset 0 2px 4px rgba(255,255,255,0.6); z-index: 3; display: flex; justify-content: center; align-items: center;">
                            <span style="font-size: 14px; font-weight: 900; color: #fff; text-shadow: 1px 1px 2px ${conf.goldDark}, -1px -1px 0 ${conf.gold3};">${conf.rankText}</span>
                        </div>

                        <div style="position: absolute; top: 35px; width: 110px; height: 110px; border-radius: 50%; background: linear-gradient(135deg, ${conf.gold3}, ${conf.gold2}, ${conf.gold3}); padding: 5px; box-shadow: 0 10px 20px rgba(0,0,0,0.4); z-index: 4;">
                            
                            <div style="width: 100%; height: 100%; border-radius: 50%; background: radial-gradient(circle, #fff, #f1f5f9); border: 2px solid ${conf.gold2}; position: relative; overflow: hidden;">
                                <svg viewBox="0 0 100 100" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 5;">
                                    <path id="curve1-${rank}" d="M 12 55 A 38 38 0 0 1 88 55" fill="transparent" />
                                    <path id="curve2-${rank}" d="M 22 58 A 28 28 0 0 1 78 58" fill="transparent" />
                                    <text font-family="Arial, sans-serif" font-weight="900" font-size="10" fill="${conf.textColor1}" letter-spacing="1">
                                        <textPath href="#curve1-${rank}" startOffset="50%" text-anchor="middle">WINNERS BATCH</textPath>
                                    </text>
                                    <text font-family="Arial, sans-serif" font-weight="900" font-size="7" fill="${conf.textColor2}" letter-spacing="0.5">
                                        <textPath href="#curve2-${rank}" startOffset="50%" text-anchor="middle">${conf.placeText}</textPath>
                                    </text>
                                </svg>
                                <img src="${photoUrl}" style="position: absolute; top: 60%; left: 50%; transform: translate(-50%, -50%); width: 55px; height: 55px; border-radius: 50%; border: 2px solid ${conf.gold2}; z-index: 6; object-fit: cover; background: #fff; box-shadow: 0 4px 8px rgba(0,0,0,0.3);">
                            </div>
                            
                            <div style="position: absolute; top: -16px; left: 50%; transform: translateX(-50%); font-size: 26px; filter: drop-shadow(0 2px 3px rgba(0,0,0,0.6)); z-index: 10;">👑</div>
                        </div>

                        <div style="position: absolute; top: 135px; z-index: 6; width: 135px; background: linear-gradient(to right, ${conf.gold2}, ${conf.gold3}, ${conf.gold2}); padding: 5px 0; text-align: center; border: 1.5px solid ${conf.goldDark}; border-radius: 4px; box-shadow: 0 5px 10px rgba(0,0,0,0.4);">
                            <div style="font-size: 7px; font-weight: 900; color: ${conf.ribbonText}; text-transform: uppercase; letter-spacing: 0.5px;">Student Achievement</div>
                        </div>

                        <div style="position: absolute; top: 160px; z-index: 5; font-size: 6px; color: var(--text-main); font-weight: 900; letter-spacing: 1px; text-transform: uppercase;">
                            ★ Academic Excellence ★
                        </div>

                        <div style="position: absolute; top: 170px; width: 100%; text-align: center; z-index: 1;">
                            ${nameHtml}
                            ${timeHtml}
                        </div>
                    </div>
                    `;
                };

                // 🟢 Hall of Fame UI (Responsive Fit)
                let hallOfFameHtml = '';
                if (globalData.published_leaderboard && globalData.published_leaderboard.topStudents && globalData.published_leaderboard.topStudents.length > 0) {
                    const pubData = globalData.published_leaderboard;
                    
                    let cardsHtml = pubData.topStudents.map(st => {
                        // 🟢 মাপে ছোট করার জন্য Scale কমানো হলো
                        let scale = st.rank === 1 ? 'scale(0.90)' : 'scale(0.65)';
                        let order = st.rank === 1 ? 2 : (st.rank === 2 ? 1 : 3);
                        let photo = st.photo || 'https://via.placeholder.com/150?text=S';
                        
                        // 🟢 নেগেটিভ মার্জিন দিয়ে জায়গা বাঁচানো হলো যাতে স্ক্রিনের বাইরে না যায়
                        let wrapMargin = st.rank === 1 ? 'margin: 0 -5px;' : 'margin: 30px -25px 0 -25px;';
                        
                        return `
                        <div style="flex: 1; order: ${order}; ${wrapMargin} display: flex; justify-content: center; z-index: ${st.rank === 1 ? '10' : '5'};">
                            ${generateRoyalBadge(st.rank, st.name, photo, st.totalMins, scale, null)}
                        </div>`;
                    }).join('');

                    hallOfFameHtml = `
    <div style="background: linear-gradient(135deg, var(--bg-card) 0%, var(--bg-body) 100%); border-radius: 20px; padding: 25px 5px 30px 5px; margin-bottom: 5px; border: 2px solid var(--primary); box-shadow: 0 8px 25px rgba(0,0,0,0.1); text-align: center; position: relative; overflow: hidden;">
                            <div style="position: absolute; top: -10px; right: -10px; font-size: 120px; color: var(--primary); opacity: 0.05;"><i class="fas fa-trophy"></i></div>
                            <h4 style="margin: 0 0 20px 0; color: var(--text-main); font-size: 18px; font-weight: 900; text-transform: uppercase; letter-spacing: 2px; position: relative; z-index: 2;">
                                ✨ HALL OF FAME ✨
                            </h4>
                            <div style="display: flex; justify-content: center; align-items: flex-start; position: relative; z-index: 2; width: 100%;">
                                ${cardsHtml}
                            </div>
                            <span style="font-size: 10px; color: #fff; font-weight: 800; background: var(--primary); padding: 5px 15px; border-radius: 12px; display: inline-block; margin-top: 15px; position: relative; z-index: 2; box-shadow: 0 4px 10px rgba(0,0,0,0.15);">TOP PRACTICE - ${pubData.period}</span>
                        </div>
                    `;
                }
                // 🟢 NEW: Exam Rankings UI for Student Portal
let examRankingHtml = '';
if (globalData.published_exam_ranking && globalData.published_exam_ranking.topStudents && globalData.published_exam_ranking.topStudents.length > 0) {
    const exData = globalData.published_exam_ranking;
    
    let exCardsHtml = exData.topStudents.map(st => {
        let scale = st.rank === 1 ? 'scale(1)' : 'scale(0.80)';
        let order = st.rank === 1 ? 2 : (st.rank === 2 ? 1 : 3);
        let photo = st.photo || 'https://via.placeholder.com/150?text=S';
        let wrapMargin = st.rank === 1 ? 'margin: 0 5px;' : 'margin: 20px -15px 0 -15px;';
        
        let rankColor = st.rank === 1 ? '#eab308' : (st.rank === 2 ? '#94a3b8' : '#d97706');
        let crown = st.rank === 1 ? '<div style="font-size:24px; margin-bottom:-10px; z-index:10; position:relative; filter: drop-shadow(0 2px 2px rgba(0,0,0,0.3));">👑</div>' : '';
        
        return `
        <div style="flex: 1; order: ${order}; ${wrapMargin} display: flex; flex-direction: column; align-items: center; z-index: ${st.rank === 1 ? '10' : '5'}; transform: ${scale};">
            ${crown}
            <div style="position: relative;">
                <img src="${photo}" style="width: 75px; height: 75px; border-radius: 50%; border: 3px solid ${rankColor}; object-fit: cover; background: #fff; box-shadow: 0 4px 10px rgba(0,0,0,0.15);">
                <div style="position: absolute; bottom: -8px; left: 50%; transform: translateX(-50%); background: ${rankColor}; color: #fff; font-size: 11px; font-weight: 900; padding: 2px 8px; border-radius: 10px; border: 2px solid #fff; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">#${st.rank}</div>
            </div>
            <div style="margin-top: 15px; font-size: 12px; font-weight: 900; color: var(--text-main); text-transform: uppercase; text-align:center;">${st.name.split(' ')[0]}</div>
            <div style="font-size: 10px; font-weight: 800; color: var(--primary); background: var(--bg-input); padding: 3px 6px; border-radius: 6px; margin-top: 4px; border: 1px solid var(--border-color);">${st.score}/${st.total} (${st.percentage}%)</div>
        </div>`;
    }).join('');

    examRankingHtml = `
    <div style="background: linear-gradient(135deg, #f8fafc 0%, #e0f2fe 100%); border-radius: 20px; padding: 25px 5px; margin-bottom: 25px; border: 2px solid #38bdf8; box-shadow: 0 8px 25px rgba(0,0,0,0.08); text-align: center; position: relative; overflow: hidden;">
        <div style="position: absolute; top: -15px; left: -15px; font-size: 100px; color: #38bdf8; opacity: 0.1;"><i class="fas fa-award"></i></div>
        <h4 style="margin: 0 0 15px 0; color: #0369a1; font-size: 16px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; position: relative; z-index: 2;">
            🏆 EXAM TOP PERFORMERS 🏆
        </h4>
        <div style="display: flex; justify-content: center; align-items: flex-start; position: relative; z-index: 2; width: 100%;">
            ${exCardsHtml}
        </div>
        <span style="font-size: 11px; color: #fff; font-weight: 800; background: #0284c7; padding: 5px 15px; border-radius: 12px; display: inline-block; margin-top: 15px; position: relative; z-index: 2; box-shadow: 0 4px 10px rgba(2,132,199,0.3); text-transform: uppercase;">${exData.examName}</span>
    </div>
    `;
}
// 🟢 NEW: Product Slider Logic for Student Portal (Updated)
let portalProducts = window.stockInventory.filter(item => {
    if (item.qty <= 0) return false;
    let access = item.slider_access !== undefined ? item.slider_access : (item.promoted || []);
    return access === 'ALL' || (Array.isArray(access) && access.includes(s.id));
});

let productSliderHtml = '';
if (portalProducts.length > 0) {
    // যতবার পোর্টাল ওপেন হবে, ততবার প্রোডাক্টগুলো রেন্ডমলি (এলোমেলোভাবে) সাজানো হবে
    portalProducts = portalProducts.sort(() => Math.random() - 0.5);

    let slidesHtml = portalProducts.map((p, index) => {
        let imageHtml = '';
        const safeName = p.name.replace(/'/g, "\\'");
        
        if (p.photo && p.photo !== 'undefined' && p.photo.trim() !== '') {
            imageHtml = `<img src="${p.photo}" style="width: 70px; height: 70px; border-radius: 12px; object-fit: cover; border: 2px solid var(--primary); box-shadow: 0 4px 8px rgba(0,0,0,0.1); cursor: zoom-in;" onclick="event.stopPropagation(); window.zoomProductImage('${p.photo}', '${safeName}')">`;
        }
        
        // 🟢 Discount Calculation for Slider (One Line)
        let priceHtml = '';
        let validMrp = parseFloat(p.mrp);
        let validPrice = parseFloat(p.price);
        
        if (!validMrp || validMrp <= validPrice) {
            priceHtml = `<div style="font-size: 16px; font-weight: 900; color: var(--success);">₹${validPrice}</div>`;
        } else {
            const discount = Math.round(((validMrp - validPrice) / validMrp) * 100);
            priceHtml = `
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 4px;">
                    <span style="color: #16a34a; font-weight: 900; font-size: 14px; display:flex; align-items:center; gap:2px;"><i class="fas fa-arrow-down"></i>${discount}%</span>
                    <span style="color: #64748b; text-decoration: line-through; font-size: 14px; font-weight: 600;">₹${validMrp}</span>
                    <span style="font-size: 16px; font-weight: 900; color: var(--text-main);">₹${validPrice}</span>
                </div>
            `;
        }
        
        let displayStyle = index === 0 ? 'flex' : 'none'; 
        return `
        <div class="portal-product-slide" id="prod-slide-${index}" style="display: ${displayStyle}; align-items: center; justify-content: space-between; gap: 15px; animation: slideInRight 0.5s ease-out; cursor: pointer;" onclick="event.stopPropagation(); window.openProductDetailsPopup('${safeName}', '${p.price}', '${p.photo}')">
            ${imageHtml}
            <div style="flex: 1; text-align: left;">
                <div style="font-size: 10px; color: var(--primary); font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 2px;"><i class="fas fa-bolt fa-fade" style="color:#f59e0b;"></i> Recommended</div>
                <div style="font-size: 14px; font-weight: bold; color: var(--text-main); line-height: 1.2; margin-bottom: 4px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${p.name}</div>
                ${priceHtml}
            </div>
            <div>
                <button onclick="event.stopPropagation(); window.sendProductQuery('${safeName}')" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; border: none; padding: 10px 15px; border-radius: 10px; font-size: 12px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 10px rgba(16,185,129,0.3);"><i class="fas fa-shopping-cart"></i> Buy</button>
            </div>
        </div>`;
    }).join('');

    productSliderHtml = `
    <style>
        @keyframes slideInRight { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
    </style>
    <div style="background: var(--bg-card); border-radius: 16px; padding: 15px; margin-bottom: 5px; border: 1px solid var(--border-color); box-shadow: 0 4px 15px rgba(0,0,0,0.04); position: relative; overflow: hidden; cursor:pointer;" onclick="window.showStudentProducts()">
        ${slidesHtml}
    </div>`;
}

// 6. Display Store Products with Discounts
window.showStudentProducts = function() {
    const urlParams = new URLSearchParams(window.location.search);
    let sId = urlParams.get('student') || localStorage.getItem('saved_student_id');
    sId = parseInt(sId);

    let stockList = (window.stockInventory || []).filter(item => {
        let access = item.store_access !== undefined ? item.store_access : [];
        return access === 'ALL' || (Array.isArray(access) && access.includes(sId));
    });
    
    let html = '<div style="max-height: 65vh; overflow-y: auto; padding: 5px; text-align: left; overflow-x: hidden;">';
    
    if (stockList.length === 0) {
        html += `<div style="text-align:center; padding:30px 20px; color:var(--text-muted); font-size:14px; font-weight:bold;">
                    <i class="fas fa-box-open" style="font-size:40px; margin-bottom:10px; color:#cbd5e1; display:block;"></i>
                    No products are currently available for you in the store.
                 </div>`;
    } else {
        stockList.forEach(item => {
            const safeName = item.name.replace(/'/g, "\\'");
            let imageHtml = '';
            if (item.photo && item.photo !== 'undefined' && item.photo.trim() !== '') {
                imageHtml = `<img src="${item.photo}" onclick="event.stopPropagation(); window.zoomProductImage('${item.photo}', '${safeName}')" style="width: 45px; height: 45px; border-radius: 8px; object-fit: cover; border: 1px solid #cbd5e1; margin-right: 12px; flex-shrink: 0; cursor:zoom-in;" title="Tap to zoom">`;
            }

            const stockStatus = item.qty > 0 
                ? `<span style="background: #dcfce7; color: #166534; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; border: 1px solid #bbf7d0; white-space: nowrap;">In Stock</span>` 
                : `<span style="background: #fee2e2; color: #991b1b; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; border: 1px solid #fecaca; white-space: nowrap;">Out of Stock</span>`;
            
            // 🟢 Get the formatted price display
            let priceHtml = window.getPriceDisplayHtml(item.price, item.mrp, false);

            html += `
                <div style="display:flex; align-items:center; background:var(--bg-card); border:1px solid var(--border-color); padding:10px; border-radius:10px; margin-bottom:8px; box-shadow:0 1px 3px rgba(0,0,0,0.05); width: 100%; box-sizing: border-box; cursor:pointer;" onclick="window.openProductDetailsPopup('${safeName}', '${item.price}', '${item.photo}')">
                    ${imageHtml}
                    <div style="flex-grow: 1; min-width: 0; padding-right: 10px;">
                        <div style="font-weight: 700; font-size: 13.5px; color: var(--text-main); line-height: 1.3; margin-bottom: 4px; word-wrap: break-word;">${item.name}</div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                            ${priceHtml}
                            ${stockStatus}
                        </div>
                    </div>
                    <div style="flex-shrink: 0;">
                        <button onclick="event.stopPropagation(); window.sendProductQuery('${safeName}')" style="background: #25D366; color: white; border: none; padding: 6px 12px; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer; box-shadow: 0 2px 4px rgba(37,211,102,0.2); display: flex; align-items: center; gap: 4px;">
                            <i class="fab fa-whatsapp" style="font-size:14px;"></i> Buy
                        </button>
                    </div>
                </div>
            `;
        });
    }
    html += '</div>';

    Swal.fire({
        title: '<div style="font-size:18px;"><i class="fas fa-store" style="color:var(--primary);"></i> Accessories Store</div>',
        html: html,
        showConfirmButton: false,
        showCloseButton: true,
        allowOutsideClick: false,
        allowEscapeKey: false,
        background: 'var(--bg-input)',
        width: '95%',
        padding: '12px'
    });
};
                                // ১. Personal Notice
                                let noticeHtml = '';
                                if (s.personal_notice && s.personal_notice.trim() !== '') {
                                    noticeHtml = `
                                    <div style="background: linear-gradient(90deg, #fffbeb, #fef3c7); padding: 12px; border-radius: 12px; border-left: 4px solid #f59e0b; margin-bottom: 20px; display: flex; align-items: center; gap: 10px;">
                                        <i class="fas fa-bell fa-shake" style="color: #d97706;"></i>
                                        <marquee scrollamount="4" style="color: #b45309; font-weight: 600;">${s.personal_notice}</marquee>
                                    </div>`;
                                }
                                

// ২. Attendance Data (ফাঁকা এন্ট্রি হাইড করার লজিক)
                                let attRecords = [];
                                Object.keys(globalAtt).forEach(date => { if(globalAtt[date][studentViewId]) attRecords.push({ date, data: globalAtt[date][studentViewId] }); });
                                attRecords.sort((a,b) => new Date(b.date) - new Date(a.date));
                                
                                // 🟢 NEW: শুধুমাত্র আসল ডেটা (Present/Absent বা Note থাকলে) ফিল্টার করা হচ্ছে
                                let validAttRecords = attRecords.filter(rec => {
                                    let status = typeof rec.data === 'object' && rec.data !== null ? rec.data.status : (typeof rec.data === 'string' ? rec.data : null);
                                    let note = typeof rec.data === 'object' && rec.data !== null && rec.data.note ? rec.data.note.trim() : '';
                                    
                                    // যদি status বা note-এর যেকোনো একটি থাকে, তবেই লিস্টে দেখাবে
                                    return (status === 'present' || status === 'absent' || note !== '');
                                });

                                let attHtml = validAttRecords.length > 0 ? validAttRecords.map(rec => {
    let status = typeof rec.data === 'object' && rec.data !== null && rec.data.status ? rec.data.status : (typeof rec.data === 'string' ? rec.data : 'Not Marked');
    let note = typeof rec.data === 'object' && rec.data !== null && rec.data.note ? rec.data.note : '';
    let time = typeof rec.data === 'object' && rec.data !== null && rec.data.time ? rec.data.time : '';
    let inst = typeof rec.data === 'object' && rec.data !== null && rec.data.instrument ? rec.data.instrument : ''; 

    let clr = status === 'present' ? 'var(--success)' : (status === 'absent' ? 'var(--danger)' : 'var(--warning)');

    const d = new Date(rec.date);
    const dayName = d.toLocaleDateString('en-IN', { weekday: 'short' });
    const formattedDate = d.toLocaleDateString('en-IN');

    let timeDisplay = time ? formatTime12H(time) : '';
    let timeBadge = timeDisplay ? `<span style="font-size:11px; color:var(--primary); background:var(--bg-body); padding:2px 6px; border-radius:4px; margin-left:5px;">🕒 ${timeDisplay}</span>` : '';
    
    let instBadge = inst ? `<span style="font-size:10px; color:var(--primary); background:var(--bg-body); padding:2px 6px; border-radius:4px; margin-left:5px; border:1px solid var(--border-color); font-weight:bold;">${inst}</span>` : '';
    
    let noteDisplay = note ? `<br><span style="font-size:11px; color:var(--text-muted); margin-top:3px; display:inline-block;">📝 ${note}</span>` : '';

    return `<div style="margin-bottom:12px; padding:15px; background:var(--bg-card); border-radius:14px; border:1px solid var(--border-color); border-left:5px solid var(--primary); display:flex; justify-content:space-between; align-items:center; box-shadow: 0 4px 6px rgba(0,0,0,0.02);">
        <div style="line-height:1.4;">
            <strong style="color:var(--text-main); font-size:15px;">${formattedDate} (${dayName})</strong>
            <div style="margin-top:5px; display:flex; gap:5px; flex-wrap:wrap;">
                ${timeBadge}
                ${instBadge}
            </div>
            ${noteDisplay}
        </div>
        <div style="color:${clr}; font-weight:900; text-transform:uppercase; font-size:14px;">${status}</div>
    </div>`;
}).join('') : '<p style="text-align:center; color:var(--text-muted); font-size:13px;">No attendance records.</p>';

// ৩. Payment Data
let feeRecords = [];
Object.keys(globalFees).forEach(month => { if(globalFees[month][studentViewId]) feeRecords.push({ month, data: globalFees[month][studentViewId] }); });

// 🟢 FIX: Payment History Sorting by Actual Payment Date (Latest payment at the top)
feeRecords.sort((a, b) => {
    const dateA = new Date(a.data.date || a.month + '-01');
    const dateB = new Date(b.data.date || b.month + '-01');
    return dateB - dateA; // descending order
});
                        
                        let paidHtml = feeRecords.length > 0 ? feeRecords.map(rec => {
    let txnHtml = rec.data.transactionId ? `<br><span style="font-size:11px; color:var(--success); font-weight:600; display:inline-block; margin-top:6px; background:var(--bg-body); padding:4px 8px; border-radius:6px; border:1px dashed var(--success);"><i class="fas fa-hashtag"></i> Txn ID: ${rec.data.transactionId}</span>` : '';
    let payDate = rec.data.date ? new Date(rec.data.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A';
    let monthName = new Date(rec.month + '-01').toLocaleString('en-US', { month: 'long', year: 'numeric' });
    
    return `
    <div style="margin-bottom:15px; padding:16px; background:var(--bg-card); border-radius:16px; border:1px solid var(--border-color); border-left:6px solid var(--success); display:flex; justify-content:space-between; align-items:center; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div>
            <strong style="color:var(--primary); font-size:16px; letter-spacing: 0.5px;">${monthName}</strong><br>
            <span style="font-size:12px; color:var(--text-muted); display:flex; align-items:center; gap:5px; margin-top:4px; font-weight: 500;">
                <i class="fas fa-calendar-check" style="color:var(--success);"></i> Paid on: ${payDate} (${rec.data.mode || 'Cash'})
            </span>
            ${txnHtml}
        </div>
        <div style="font-size:18px; font-weight:900; color:var(--success); background:var(--bg-body); padding:8px 14px; border-radius:12px; border:1px solid var(--border-color);">₹${rec.data.amount}</div>
    </div>`;
}).join('') : '<p style="text-align:center; color:var(--text-muted); font-size:14px; padding:20px; background:var(--bg-card); border-radius:12px; border:1px dashed var(--border-color);">No payment records found.</p>';
// ৪. Due Data (Updated for Monthly & Per Class)
let dueHtml = '';
let dueMonthsDetails = [];
let totalDueAmountPortal = 0;

const portalNow = new Date();
const portalToday = portalNow.getDate();
const portalDUE_DATE = 10; 
const feeType = s.fee_type || 'monthly';

// পোর্টালে প্রেজেন্ট গোনার ফাংশন
const getPortalPresentCount = (monthStr) => {
    let count = 0;
    Object.keys(globalAtt).forEach(date => {
        if (date.startsWith(monthStr) && globalAtt[date][studentViewId]) {
            let stat = globalAtt[date][studentViewId];
            let statVal = typeof stat === 'object' ? stat.status : stat;
            if(statVal === 'present') count++;
        }
    });
    return count;
};

let iterDate = new Date(s.joining_date);
if (!isNaN(iterDate.getTime())) {
    iterDate.setDate(1);
    while (iterDate <= portalNow) {
        const y = iterDate.getFullYear();
        const m = iterDate.getMonth() + 1;
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`;
        
        let isPastDue = false;
        if (y < portalNow.getFullYear()) isPastDue = true;
        else if (y === portalNow.getFullYear() && m - 1 < portalNow.getMonth()) isPastDue = true;
        else if (y === portalNow.getFullYear() && m - 1 === portalNow.getMonth() && portalToday > portalDUE_DATE) isPastDue = true;

        let wasActive = false;
        const monthEnd = new Date(y, m, 0, 23, 59, 59);
        const joinDate = new Date(s.joining_date);
        if (joinDate <= monthEnd) {
            const history = (s.status?.history || []).sort((a, b) => new Date(a.date) - new Date(b.date));
            let statusAtStart = 'Active'; 
            for (let i = 0; i < history.length; i++) { 
                if (new Date(history[i].date) < new Date(y, m - 1, 1)) statusAtStart = history[i].status; 
            }
            let changesInMonth = history.filter(h => { 
                const d = new Date(h.date); 
                return d >= new Date(y, m - 1, 1) && d <= monthEnd; 
            });
            if (changesInMonth.length === 0) {
                wasActive = (statusAtStart === 'Active');
            } else {
                const lastChange = changesInMonth[changesInMonth.length - 1];
                wasActive = lastChange.status === 'Inactive' ? new Date(lastChange.date).getDate() > 10 : true;
            }
        }

        // 🟢 Monthly vs Per Class Logic
        if (wasActive) {
            const isPaid = globalFees[monthStr]?.[studentViewId]?.status === 'paid';
            if (!isPaid) {
                const presentDays = getPortalPresentCount(monthStr);
                const formattedMonth = new Date(y, m - 1).toLocaleString('en-US', { month: 'short', year: 'numeric' });
                
                if (feeType === 'per_class') {
                    if (presentDays > 0) {
                        let amt = presentDays * (s.fee_amount || 0);
                        totalDueAmountPortal += amt;
                        dueMonthsDetails.push(`${formattedMonth} (x${presentDays})`);
                    }
                } else {
                    if (presentDays > 0 || isPastDue) {
                        totalDueAmountPortal += (s.fee_amount || 500);
                        dueMonthsDetails.push(formattedMonth);
                    }
                }
            }
        }
        iterDate.setMonth(iterDate.getMonth() + 1);
    }
}

if(totalDueAmountPortal > 0) {
    dueHtml = `
    <style>@keyframes pulseWarning { 0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); } 70% { box-shadow: 0 0 0 15px rgba(239, 68, 68, 0); } 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); } }</style>
    <div style="background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-radius:16px; padding:20px; margin-bottom:25px; border: 2px solid #f87171; text-align: center; animation: pulseWarning 2s infinite;">
        <div style="background: #ef4444; color: white; width: 45px; height: 45px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 22px; margin: 0 auto 10px auto;">
            <i class="fas fa-exclamation-triangle"></i>
        </div>
        <h4 style="margin:0; color:#b91c1c; font-size:16px; font-weight: 800; text-transform:uppercase; letter-spacing: 1px;">Payment Overdue</h4>
        <p style="margin:8px 0; font-size:32px; font-weight:900; color:#dc2626;">₹${totalDueAmountPortal}</p>
        <p style="margin:0; font-size:13px; color:#991b1b; font-weight: 600;">Due for: ${dueMonthsDetails.join(', ')}</p>
    </div>`;
}

// ==========================================
// 🟢 STUDENT PORTAL EXAM LISTENER & TIMER LOGIC
// ==========================================

window.activeExamData = null;
window.currentQIndex = 0;
window.examTimerInterval = null;
window.studentAnswers = {};

// 🟢 FIX 2: Student Portal Exam Checker (Reference Error Fix)
window.checkPendingExams = async function(studentObj, managerUidStr) {
    if (!studentObj || !managerUidStr) return;

    const docRef = db.collection('music_classes').doc(managerUidStr);
    const snap = await docRef.collection('active_exams').get();
    
    let pendingExamHtml = '';
    
    snap.forEach(doc => {
        const exam = doc.data();
        // 🟢 's' এর বদলে studentObj ব্যবহার করা হয়েছে
        const hasTaken = (studentObj.exams || []).some(e => e.examId === exam.id);
        
        if (exam.assignedStudents && exam.assignedStudents.includes(parseInt(studentObj.id)) && !hasTaken) {
            pendingExamHtml += `
                <div style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); padding: 15px; border-radius: 12px; border: 2px dashed #f59e0b; margin-bottom: 15px; display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <div style="font-weight:900; font-size:15px; color:#b45309;"><i class="fas fa-file-alt"></i> ${exam.title}</div>
                        <div style="font-size:11px; color:#92400e; margin-top:3px;">Subject: ${exam.subject} | Timer: ${exam.timer}s/Question</div>
                    </div>
                    <button onclick='window.startLiveExam(${JSON.stringify(exam)})' style="background:#f59e0b; color:white; border:none; padding:10px 15px; border-radius:8px; font-weight:bold; cursor:pointer; box-shadow: 0 4px 6px rgba(245,158,11,0.3);">
                        Start Exam Now
                    </button>
                </div>
            `;
        }
    });

    if(pendingExamHtml) {
        let div = document.getElementById('studentPendingExamsArea');
        if(!div) {
            div = document.createElement('div');
            div.id = 'studentPendingExamsArea';
            // 🟢 প্রোফাইল সেকশনের ঠিক নিচে এক্সাম বসানো হচ্ছে
            const profileSection = document.querySelector('div[style*="text-align: center; margin-bottom: 25px;"]');
            if (profileSection) {
                profileSection.parentNode.insertBefore(div, profileSection.nextSibling);
            }
        }
        div.innerHTML = pendingExamHtml;
    }
};
// লাইভ এক্সাম উইন্ডো
window.startLiveExam = function(examData) {
    window.activeExamData = examData;
    window.currentQIndex = 0;
    window.studentAnswers = {};
    window.examStartTime = Date.now(); // 🟢 NEW: এক্সাম শুরুর সময় সেভ করা হলো
    window.showQuestionUI();
};

window.showQuestionUI = function() {
    const exam = window.activeExamData;
    if (window.currentQIndex >= exam.questions.length) {
        window.submitFinalExam();
        return;
    }

    const q = exam.questions[window.currentQIndex];
    let timeLeft = exam.timer;

    Swal.fire({
        title: `<div style="display:flex; justify-content:space-between; font-size:14px; color:var(--text-muted);"><span>Question ${window.currentQIndex + 1}/${exam.questions.length}</span> <span id="exam-timer-display" style="color:var(--danger); font-weight:bold;"><i class="fas fa-clock"></i> ${timeLeft}s</span></div>`,
        html: `
            <div style="text-align:left; background:var(--bg-card); padding:15px; border-radius:12px; font-size:16px; font-weight:bold; color:var(--text-main); margin-bottom:15px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                ${q.questionText}
            </div>
            <div style="display:flex; flex-direction:column; gap:10px;">
                ${['A', 'B', 'C', 'D'].map(opt => q.options[opt] ? `
                    <button onclick="window.recordAnswer('${opt}')" style="background:var(--bg-input); border:1px solid var(--border-color); padding:12px; border-radius:8px; text-align:left; font-size:14px; cursor:pointer; color:var(--text-main); transition:0.2s;">
                        <b>${opt}.</b>${q.options[opt]}
                    </button>
                ` : '').join('')}
            </div>
        `,
        showConfirmButton: false,
        allowOutsideClick: false,
        allowEscapeKey: false
    });

    // টাইমার লজিক
    clearInterval(window.examTimerInterval);
    window.examTimerInterval = setInterval(() => {
        timeLeft--;
        const timerDisplay = document.getElementById('exam-timer-display');
        if(timerDisplay) timerDisplay.innerHTML = `<i class="fas fa-clock"></i> ${timeLeft}s`;
        
        if (timeLeft <= 0) {
            clearInterval(window.examTimerInterval);
            window.recordAnswer(null); // টাইম শেষ, উত্তর null ধরে পরের প্রশ্নে যাবে
        }
    }, 1000);
};

window.recordAnswer = function(selectedOpt) {
    clearInterval(window.examTimerInterval);
    const q = window.activeExamData.questions[window.currentQIndex];
    window.studentAnswers[window.currentQIndex] = {
        selected: selectedOpt,
        isCorrect: selectedOpt === q.correctAnswer
    };
    window.currentQIndex++;
    window.showQuestionUI();
};

// 🟢 FIX 3: Safe Exam Submission (With Detailed Q&A Log)
window.submitFinalExam = async function() {
    const exam = window.activeExamData;
    let correctCount = 0;
    
    let detailedLog = []; // 🟢 নতুন: স্টুডেন্টের বিস্তারিত উত্তর সেভ করার জন্য

    exam.questions.forEach((q, idx) => {
        const ans = window.studentAnswers[idx] || { selected: null, isCorrect: false };
        if(ans.isCorrect) correctCount++;
        
        detailedLog.push({
            qText: q.questionText,
            options: q.options,
            correct: q.correctAnswer,
            selected: ans.selected,
            isCorrect: ans.isCorrect
        });
    });

    const totalMarks = exam.questions.length;
    const obtainedMarks = correctCount;
    const percentage = ((obtainedMarks / totalMarks) * 100).toFixed(1);

    const endTime = Date.now();
    const timeTakenSeconds = Math.floor((endTime - window.examStartTime) / 1000);
    
    let m = Math.floor(timeTakenSeconds / 60);
    let s = timeTakenSeconds % 60;
    let timeTakenStr = m > 0 ? `${m}m ${s}s` : `${s}s`;

    const resultData = {
        id: Date.now(),
        examId: exam.id,
        examName: exam.title,
        subject: exam.subject,
        date: new Date().toISOString().split('T')[0],
        totalMarks: totalMarks,
        obtainedMarks: obtainedMarks,
        percentage: percentage,
        timeTaken: timeTakenStr,
        timeTakenSeconds: timeTakenSeconds,
        detailedLog: detailedLog, // 🟢 স্টুডেন্ট কী উত্তর দিয়েছে তা এখানে সেভ হলো
        remarks: percentage >= 80 ? 'Excellent' : (percentage >= 40 ? 'Passed' : 'Needs Improvement')
    };

    const urlParams = new URLSearchParams(window.location.search);
    const safeManagerUid = urlParams.get('manager') || localStorage.getItem('saved_manager_id');
    const safeStudentId = urlParams.get('student') || localStorage.getItem('saved_student_id');

    const studentRef = db.collection('music_classes').doc(safeManagerUid).collection('students').doc(String(safeStudentId));
    
    await studentRef.set({
        exams: firebase.firestore.FieldValue.arrayUnion(resultData)
    }, { merge: true });

    Swal.fire({
        title: 'Exam Completed!',
        html: `You scored <b>${obtainedMarks} out of ${totalMarks}</b>.<br>Time taken: <b>${timeTakenStr}</b><br><br>Your percentage is <b>${percentage}%</b>.`,
        icon: percentage >= 40 ? 'success' : 'warning',
        confirmButtonText: 'Back to Portal',
        confirmButtonColor: 'var(--primary)'
    }).then(() => {
        window.location.reload(); 
    });
};
                                // ৫. Study Materials Data
                                let materialsHtml = '';
                                if (s.study_materials && s.study_materials.length > 0) {
                                    materialsHtml = s.study_materials.sort((a,b) => new Date(b.date) - new Date(a.date)).map(mat => {
    let icon = mat.type === 'video' ? '<i class="fab fa-youtube" style="color:#ef4444;"></i>' : (mat.type === 'pdf' ? '<i class="fas fa-file-pdf" style="color:#ef4444;"></i>' : '<i class="fas fa-music" style="color:var(--primary);"></i>');
    return `<div style="padding:12px; background:var(--bg-card); border-radius:12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; border:1px solid var(--border-color); border-left:4px solid var(--primary); box-shadow: 0 2px 5px rgba(0,0,0,0.02);">
        <div style="display:flex; align-items:center; gap:10px;">
            <div style="font-size:20px;">${icon}</div>
            <div>
                <div style="font-weight:700; color:var(--text-main); font-size:13px;">${mat.title}</div>
                <div style="font-size:10px; color:var(--text-muted);">Uploaded: ${new Date(mat.date).toLocaleDateString('en-IN')}</div>
            </div>
        </div>
        <a href="${mat.link}" target="_blank" style="background:var(--primary); color:#fff; padding:6px 14px; border-radius:8px; text-decoration:none; font-size:11px; font-weight:700; box-shadow: 0 4px 8px rgba(0,0,0,0.1);">View</a>
    </div>`;
}).join('');
                                } else {
                                    materialsHtml = '<p style="text-align:center; color:gray; font-size:12px;">No materials shared yet.</p>';
                                }

// 🟢 NEW: Active/Inactive & Practice Permission Check for Portal
const isStudentActive = isStudentCurrentlyActive(s);
const canLogPractice = s.allow_practice_log !== false; 

let badgeHtml = '';
let inactiveDetailsHtml = '';
let practiceLogFormHtml = '';

if (isStudentActive && canLogPractice) {
    // 🟢 অ্যাক্টিভ ব্যাজ (মাঝে থাকবে)
    badgeHtml = `<div style="margin-top: 8px;"><span style="background:#dcfce7; color:#166534; padding:6px 16px; border-radius:20px; font-size:13px; font-weight:700; border: 1px solid #bbf7d0; display:inline-block;">Active Student</span></div>`;
    
    // 🟢 NEW: Beautiful Class/Instrument Dropdown Logic
    let classList = s.class ? s.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : ['Music'];
    
    const getInstrumentIcon = (name) => {
        const n = name.toLowerCase();
        if (n.includes('bass guitar') || n.includes('bass')) return '🎸';
        if (n.includes('guitar')) return '🎸';
        if (n.includes('keyboard') || n.includes('piano')) return '🎹';
                if (n.includes('violin')) return '🎻';
        if (n.includes('mandolin')) return '🪕';
        return '🎵';
    };

    let classOptionsHtml = classList.map(c => `<option value="${c}">${getInstrumentIcon(c)} ${c}</option>`).join('');
    
    let classSelectDisabled = classList.length === 1 
        ? 'disabled style="background: #f1f5f9; color: #64748b; font-weight: 600; border: 1px solid #e2e8f0; cursor: not-allowed;"' 
        : 'style="background: #ffffff; color: #4f46e5; font-weight: 700; border: 2px solid #a5b4fc; box-shadow: 0 4px 10px rgba(79, 70, 229, 0.15); cursor: pointer;"';

    practiceLogFormHtml = `
    <div style="margin-bottom: 15px; position: relative;">
        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); margin-bottom: 5px; display: block; text-align: left; text-transform: uppercase; letter-spacing: 0.5px;">
            <i class="fas fa-music" style="color: var(--primary);"></i> Select Subject
        </label>
        
        <select id="practiceClassSelect" ${classSelectDisabled} style="width: 100%; padding: 12px 15px; border-radius: 10px; font-size: 15px; outline: none; box-sizing: border-box; appearance: none; -webkit-appearance: none; transition: all 0.3s; background: var(--bg-card); color: var(--text-main); border: 2px solid var(--border-color); box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
            ${classOptionsHtml}
        </select>
    </div>

    <div style="margin-bottom: 15px; display: flex; align-items: center; gap: 10px; background: var(--bg-body); padding: 10px; border-radius: 8px; border: 1px dashed var(--primary);">
        <span style="font-size: 13px; color: var(--text-main); font-weight: 600;"><i class="fas fa-clock" style="color: var(--primary);"></i> Time:</span>
        <input type="time" id="practiceTimeInput" style="flex: 1; padding: 8px; border: 1px solid var(--border-color); border-radius: 6px; font-size: 13px; outline: none; color: var(--text-main); background: var(--bg-card);">
        <span style="font-size: 10px; color: var(--text-muted);">(Optional)</span>
    </div>

    <div style="display: flex; gap: 10px; margin-bottom: 15px;">
        <div style="width: 40%; display: flex; gap: 5px;">
            <input type="number" id="practiceHours" placeholder="Hrs" min="0" style="width: 50%; padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 13px; outline: none; box-sizing: border-box; text-align: center; background: var(--bg-card); color: var(--text-main);">
            <input type="number" id="practiceMinutes" placeholder="Mins" min="0" max="59" style="width: 50%; padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 13px; outline: none; box-sizing: border-box; text-align: center; background: var(--bg-card); color: var(--text-main);">
        </div>
        <input type="text" id="practiceTopic" placeholder="Topic (Optional)" style="width: 60%; padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 13px; outline: none; box-sizing: border-box; background: var(--bg-card); color: var(--text-main);">
    </div>
    
    <button onclick="submitPracticeLog(${studentViewId})" style="width: 100%; background: var(--primary); color: white; border: none; padding: 12px; border-radius: 10px; font-weight: 700; font-size: 15px; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.1); transition: transform 0.2s;">
        <i class="fas fa-check-circle" style="margin-right: 5px;"></i> Log Practice
    </button>`;
} 
else if (isStudentActive && !canLogPractice) {
    badgeHtml = `<div style="margin-top: 8px;"><span style="background:#dcfce7; color:#166534; padding:6px 16px; border-radius:20px; font-size:13px; font-weight:700; border: 1px solid #bbf7d0; display:inline-block;">Active Student</span></div>`;
    
    practiceLogFormHtml = `
    <div style="background: #fff7ed; padding: 15px; border-radius: 8px; border: 1px dashed #fdba74; text-align: center; color: #9a3412;">
        <i class="fas fa-user-lock" style="font-size: 24px; margin-bottom: 8px;"></i>
        <div style="font-size: 13px; font-weight: 600;">Practice Logging Disabled</div>
        <div style="font-size: 11px; margin-top: 4px;">Teacher has temporarily disabled practice logging for your profile. Please contact Srikanta Banerjee.</div>
    </div>`;
} 
else {
    // 🟢 ইনঅ্যাক্টিভ ব্যাজ
    badgeHtml = `<div style="margin-top: 8px; display: block;"><span style="background:#fee2e2; color:#991b1b; padding:6px 16px; border-radius:20px; font-size:13px; font-weight:700; border: 1px solid #fecaca; display:inline-block;">Inactive Student</span></div>`;
    
    let inactiveDateText = 'N/A';
    let durationText = '';
    if (s.status && s.status.history && s.status.history.length > 0) {
        const sortedHistory = [...s.status.history].sort((a, b) => new Date(b.date) - new Date(a.date));
        if (sortedHistory[0].status === 'Inactive') {
            const inactiveDate = new Date(sortedHistory[0].date);
            inactiveDateText = inactiveDate.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
            
            const today = new Date();
            let y = today.getFullYear() - inactiveDate.getFullYear();
            let m = today.getMonth() - inactiveDate.getMonth();
            let d = today.getDate() - inactiveDate.getDate();
            
            if (d < 0) { m--; const lm = new Date(today.getFullYear(), today.getMonth(), 0); d += lm.getDate(); }
            if (m < 0) { y--; m += 12; }
            
            let dur = [];
            if (y > 0) dur.push(y + ' Yrs');
            if (m > 0) dur.push(m + ' Mths');
            if (d > 0) dur.push(d + ' Days');
            if (dur.length === 0) dur.push('Today');
            durationText = `(Duration: ${dur.join(', ')})`;
        }
    }
    
    inactiveDetailsHtml = `<div style="margin-top: 12px; font-size: 13px; color: #ef4444; font-weight: 600; background: #fef2f2; padding: 10px 20px; border-radius: 12px; display: inline-block; border: 1px dashed #fca5a5;">Inactive Since: ${inactiveDateText} <br> <span style="font-size:12px; color:#b91c1c;">${durationText}</span></div>`;
    
    practiceLogFormHtml = `
    <div style="background: #fef2f2; padding: 15px; border-radius: 8px; border: 1px dashed #fca5a5; text-align: center; color: #dc2626;">
        <i class="fas fa-lock" style="font-size: 24px; margin-bottom: 8px;"></i>
        <div style="font-size: 13px; font-weight: 600;">Practice Logging is Disabled</div>
        <div style="font-size: 11px; margin-top: 4px;">You cannot log practice while your status is Inactive. Please contact your teacher to reactivate your profile.</div>
    </div>`;
}


// 🟢 স্টুডেন্ট পোর্টালে "গত পিরিয়ডের" (Past Period) রেজাল্ট অনুযায়ী ব্যাজ লজিক (Final Fix)
let rank = null;
let rankType = ""; 
let totalBadgeMins = 0; 

// pLogs থেকে ডেটা নিয়ে চেক করবে (কারণ students অ্যারে পোর্টালে ফাঁকা থাকে)
let allLogs = [...(pLogs || [])];
if (s.practice_log) {
    s.practice_log.forEach(l => {
        if(!allLogs.some(pl => String(pl.id) === String(l.id))) {
            allLogs.push({...l, studentId: s.id});
        }
    });
}
// 🟢 FIX: সব স্টুডেন্টের ডেটা থেকে ডুপ্লিকেট রিমুভ করা হলো
allLogs = allLogs.filter((v,i,a) => a.findIndex(t => String(t.id) === String(v.id)) === i);

if (allLogs.length > 0) {
    const _now = new Date();
    
    // --- ১. গত সপ্তাহের ডেট রেঞ্জ (Sunday to Saturday) ---
    const _lastSunday = new Date(_now);
    _lastSunday.setDate(_now.getDate() - _now.getDay() - 7);
    _lastSunday.setHours(0, 0, 0, 0);
    
    const _lastSaturday = new Date(_lastSunday);
    _lastSaturday.setDate(_lastSunday.getDate() + 6);
    _lastSaturday.setHours(23, 59, 59, 999);

    // --- ২. গত মাসের ডেট রেঞ্জ ---
    const _firstOfLastMonth = new Date(_now.getFullYear(), _now.getMonth() - 1, 1);
    const _lastOfLastMonth = new Date(_now.getFullYear(), _now.getMonth(), 0, 23, 59, 59);

    // র‍্যাংক এবং টাইম চেক করার ফাংশন
    function checkRankForPeriod(start, end) {
        let statsMap = {};
        allLogs.forEach(log => {
            const parts = log.date.split('/');
            let logDate = parts.length === 3 ? new Date(parts[2], parts[1] - 1, parts[0]) : new Date(log.date);
            logDate.setHours(0,0,0,0);
            if (logDate >= start && logDate <= end) {
                if(!statsMap[log.studentId]) statsMap[log.studentId] = 0;
                statsMap[log.studentId] += (parseInt(log.minutes) || 0);
            }
        });
        
        if(statsMap[s.id]) totalBadgeMins = statsMap[s.id];
        
        let sorted = Object.keys(statsMap).map(id => ({ id: parseInt(id), mins: statsMap[id] })).sort((a,b) => b.mins - a.mins);
        return sorted.findIndex(st => parseInt(st.id) === parseInt(s.id));
    }

    // গত সপ্তাহের র‍্যাংক চেক
    let wIndex = checkRankForPeriod(_lastSunday, _lastSaturday);
    if (wIndex !== -1 && wIndex < 3) {
        rank = wIndex + 1;
        rankType = "Last Week";
    } else {
        // গত সপ্তাহে না থাকলে গত মাসের র‍্যাংক চেক
        let mIndex = checkRankForPeriod(_firstOfLastMonth, _lastOfLastMonth);
        if (mIndex !== -1 && mIndex < 3) {
            rank = mIndex + 1;
            rankType = "Last Month";
        }
    }
}

// 🟢 ১. ব্যাজে ক্লিক করলে মেসেজ দেখানোর ফাংশন (Compact Mobile Size)
window.showBadgeDetails = function(r, rType, tMins) {
    let titleText = r === 1 ? 'Champion! 🏆' : (r === 2 ? 'Great Job! 🌟' : 'Well Done! ⭐');
    
    let h = Math.floor(tMins / 60); 
    let m = tMins % 60;
    let timeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;

    const now = new Date();
    let dateRangeStr = "";
    
    if (rType === "Last Week") {
        const lastSunday = new Date(now);
        lastSunday.setDate(now.getDate() - now.getDay() - 7);
        const lastSaturday = new Date(lastSunday);
        lastSaturday.setDate(lastSunday.getDate() + 6);
        const startStr = lastSunday.toLocaleDateString('en-IN', {day:'2-digit', month:'short'});
        const endStr = lastSaturday.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
        dateRangeStr = `<div style="font-size:11px; color:#475569; margin-top:4px; font-weight:700; background:#f1f5f9; display:inline-block; padding:4px 10px; border-radius:12px; border:1px solid #e2e8f0;">📅 ${startStr} to ${endStr}</div>`;
    } else if (rType === "Last Month") {
        const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        dateRangeStr = `<div style="font-size:11px; color:#475569; margin-top:4px; font-weight:700; background:#f1f5f9; display:inline-block; padding:4px 10px; border-radius:12px; border:1px solid #e2e8f0;">📅 ${lm.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>`;
    }

    Swal.fire({
        title: `<span style="font-size: 20px;">${titleText}</span>`,
        html: `
            <style>
                .swal2-icon.swal2-success { transform: scale(0.6); margin: 0 auto 5px auto !important; }
                div:where(.swal2-container) .swal2-html-container { margin-top: 5px !important; }
            </style>
            <div style="font-size:13px; color:var(--text-main); line-height:1.4;">
                You secured <b style="color:var(--primary); font-size:15px;">Rank #${r}</b> in <b>${rType}</b>!
                <div style="margin: 6px 0;">${dateRangeStr}</div>
                <div style="background: rgba(16, 185, 129, 0.1); border: 1px dashed #10b981; padding: 8px; border-radius: 8px; color: #047857; font-weight: bold; font-size: 14px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; margin-top: 4px;">
                    <i class="fas fa-stopwatch"></i> Total Time: ${timeStr}
                </div>
                <div style="color:#64748b; font-size:11px; font-weight:500; margin-top:8px;">Keep up the amazing work! 🎸🎹</div>
            </div>`,
        icon: 'success',
        confirmButtonColor: 'var(--primary)',
        confirmButtonText: 'Awesome!',
        width: '85%',
        padding: '10px 10px 15px 10px'
    });
};
// =======================================================
// 🟢 Student Profile Badge Design (PRACTICE + EXAM RANKS)
// =======================================================
let myExamRank = null;
let myExamData = null;

// 🟢 চেক করা হচ্ছে স্টুডেন্ট এক্সামে টপ ৩-এ আছে কিনা
if (globalData.published_exam_ranking && globalData.published_exam_ranking.topStudents) {
    myExamData = globalData.published_exam_ranking.topStudents.find(st => String(st.id) === String(s.id));
    if (myExamData && myExamData.rank <= 3) {
        myExamRank = myExamData.rank;
    }
}

let profileImageBadgeHtml = '';
let sPhoto = s.photo || 'https://via.placeholder.com/150?text=S';

// 🟢 নতুন নিরাপদ পপআপ ফাংশন (যাতে কোড স্ক্রিনে না ভেসে ওঠে)
window.showExamBadgeDetails = function(rank, examName, score, total, percentage) {
    Swal.fire({
        title: '<span style="font-size: 20px;">Exam Champion! 🏆</span>',
        html: `
            <div style="font-size:14px; color:var(--text-main); line-height:1.5;">
                You secured <b style="color:var(--primary); font-size:16px;">Rank #${rank}</b> in<br>
                <b style="color:#d97706;">${examName}</b>!<br><br>
                <div style="background: rgba(16, 185, 129, 0.1); border: 1px dashed #10b981; padding: 8px; border-radius: 8px; color: #047857; font-weight: bold; display: inline-block;">
                    Score: ${score}/${total} (${percentage}%)
                </div>
            </div>
        `,
        icon: 'success',
        confirmButtonColor: 'var(--primary)'
    });
};

if (rank && myExamRank) {
    // 🟢 স্টুডেন্ট যদি প্র্যাকটিস এবং এক্সাম দুটিতেই টপ র‍্যাংক করে
    let safeExamName = globalData.published_exam_ranking.examName ? globalData.published_exam_ranking.examName.replace(/'/g, "\\'") : 'Exam';
    let examClick = `window.showExamBadgeDetails(${myExamRank}, '${safeExamName}', ${myExamData.score}, ${myExamData.total}, ${myExamData.percentage})`;
    let pracClick = `window.showBadgeDetails(${rank}, '${rankType}', ${totalBadgeMins})`;
    
    profileImageBadgeHtml = `
    <div style="display:flex; justify-content:center; gap:15px; margin-top: 25px; margin-bottom: 25px;">
        ${generateRoyalBadge(rank, "Practice", sPhoto, null, 'scale(0.85)', pracClick)}
        ${generateRoyalBadge(myExamRank, "Exam", sPhoto, null, 'scale(0.85)', examClick)}
    </div>
    <div style="font-size: 10px; color: var(--text-muted); margin-top: -10px; margin-bottom: 15px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">👆 Tap badges for details</div>`;
    
} else if (myExamRank) {
    // 🟢 শুধুমাত্র এক্সামে টপ র‍্যাংক করলে
    let safeExamName = globalData.published_exam_ranking.examName ? globalData.published_exam_ranking.examName.replace(/'/g, "\\'") : 'Exam';
    let examClick = `window.showExamBadgeDetails(${myExamRank}, '${safeExamName}', ${myExamData.score}, ${myExamData.total}, ${myExamData.percentage})`;
    
    profileImageBadgeHtml = `
    <div style="margin-top: 25px; margin-bottom: 25px;">
        ${generateRoyalBadge(myExamRank, null, sPhoto, null, 'scale(1.1)', examClick)}
        <div style="font-size: 10px; color: var(--text-muted); margin-top: 15px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">👆 Tap photo for Exam details</div>
    </div>`;
    
} else if (rank) {
    // 🟢 শুধুমাত্র প্র্যাকটিসে টপ র‍্যাংক করলে
    let pracClick = `window.showBadgeDetails(${rank}, '${rankType}', ${totalBadgeMins})`;
    
    profileImageBadgeHtml = `
    <div style="margin-top: 25px; margin-bottom: 25px;">
        ${generateRoyalBadge(rank, null, sPhoto, null, 'scale(1.1)', pracClick)}
        <div style="font-size: 10px; color: var(--text-muted); margin-top: 15px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">👆 Tap photo for Practice details</div>
    </div>`;
    
} else {
    // 🟢 কোনো র‍্যাংক না থাকলে সাধারণ ছবি
    profileImageBadgeHtml = `
    <div style="position:relative; display:inline-block; margin-bottom: 10px;">
        <img src="${sPhoto}" style="width:110px; height:110px; border-radius:50%; border:5px solid var(--bg-card); object-fit:cover; background:var(--bg-input); box-shadow:0 8px 16px rgba(0,0,0,0.1);">
    </div>`;
}
// ৬. HTML Structure (Themed)
document.body.innerHTML = `
    <style>
        .modal-portal { display:none; position:fixed; z-index:20000; left:0; top:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.7); align-items:center; justify-content:center; backdrop-filter: blur(4px); }
        .modal-content-portal { background:var(--bg-card); width:90%; max-width:400px; padding:25px; border-radius:24px; max-height:80vh; overflow-y:auto; position:relative; animation: slideUp 0.3s ease; box-shadow: 0 10px 25px rgba(0,0,0,0.1); border: 1px solid var(--border-color); color: var(--text-main); }
        @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .scroller-box { max-height: 350px; overflow-y: auto; padding-right: 5px; }
        .scroller-box::-webkit-scrollbar { width: 4px; }
        .scroller-box::-webkit-scrollbar-thumb { background: var(--secondary); border-radius: 4px; }
        .close-btn { position:absolute; top:15px; right:20px; font-size:24px; cursor:pointer; color:var(--text-muted); background: var(--bg-input); width: 35px; height: 35px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
    </style>
    
    <div style="background: var(--bg-body); min-height: 100vh; font-family: 'Poppins', sans-serif; padding-bottom: 100px; color: var(--text-main); transition: background 0.3s, color 0.3s;">
        <div style="background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); padding: 40px 20px 90px 20px; text-align:center; color:#fff; border-radius: 0 0 35px 35px; box-shadow: 0 4px 15px rgba(0,0,0,0.3); position: relative;">
            
            <button onclick="openThemeSelector()" style="position: absolute; top: 20px; right: 20px; background: rgba(255,255,255,0.2); border: none; color: white; width: 38px; height: 38px; border-radius: 50%; font-size: 16px; cursor: pointer; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(5px); box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                <i class="fas fa-palette"></i>
            </button>

            <h3 style="margin:0; font-size:12px; font-weight:400; opacity:0.9; letter-spacing: 1px;">STUDENT PORTAL</h3>
            <h2 style="margin:5px 0 0 0; font-size:24px; font-weight:700;">Welcome, ${s.name.split(' ')[0]}!</h2>
        </div>

        <div style="margin-top:-60px; padding:0 20px; position: relative; z-index: 10;">
                        <div style="text-align: center; margin-bottom: 25px;">
                            ${profileImageBadgeHtml}
                            <h2 style="margin:10px 0 5px 0; color:var(--text-main); font-size:20px; font-weight: 700;">${s.name}</h2>
                            ${badgeHtml}
                            ${inactiveDetailsHtml}
                        </div>

            ${hallOfFameHtml}
            ${examRankingHtml}
            ${productSliderHtml}
            ${noticeHtml}
            <div id="studentJoinArea" style="display:none; background: #ecfdf5; border: 2px dashed #10b981; padding: 20px; border-radius: 16px; margin: 20px 0; text-align:center; box-shadow: 0 4px 15px rgba(16, 185, 129, 0.2);">
    <h3 style="color:#047857; margin:0 0 10px 0;"><i class="fas fa-satellite-dish fa-fade" style="color: red;"></i> Live Class Started!</h3>
    <p style="font-size: 12px; color: #065f46; margin-bottom: 15px;">Your teacher is waiting for you in the class.</p>
    <button onclick="startJitsiCall(activeRoomName, 'jitsi-container-student', '${s.name}')" style="background:#10b981; color:white; border:none; padding:12px 20px; border-radius:8px; font-weight:bold; font-size:16px; cursor:pointer; width: 100%; box-shadow: 0 4px 10px rgba(16,185,129,0.3);">
        <i class="fas fa-video"></i> Join Class Now
    </button>
</div>
<div id="jitsi-container-student" style="height: 500px; width: 100%; border-radius: 12px; overflow: hidden; display: none; margin: 20px 0; border: 2px solid var(--primary); box-shadow: 0 10px 25px rgba(0,0,0,0.1);"></div>
            <div style="margin-top: 5px; background: var(--bg-card); border-radius: 16px; padding: 20px; box-shadow: 0 4px 15px rgba(0,0,0,0.04); border-top: 4px solid var(--success);">
    <h4 style="margin:0 0 15px 0; color:var(--text-main); font-size:16px;">
        <i class="fas fa-stopwatch" style="color:var(--success); margin-right:5px;"></i> Daily Practice Log
    </h4>
                
                ${practiceLogFormHtml}
                
                <div style="margin-top: 20px; border-top: 1px dashed var(--border-color); padding-top: 15px;">
            <h4 style="margin:0 0 10px 0; color:var(--text-main); font-size:14px; font-weight:600;">
                <i class="fas fa-history" style="color:var(--primary); margin-right:5px;"></i> Practice Log
            </h4>
            <div id="practiceHistoryPortal" class="scroller-box" style="max-height: 250px; overflow-y: auto; background: var(--bg-input); padding: 12px; border-radius: 12px; border: 1px solid var(--border-color);">
                </div>
        </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:12px; margin-bottom: 25px; margin-top: 25px;">
                <button onclick="document.getElementById('m-profile').style.display='flex'" style="width:100%; background:var(--bg-card); padding:16px 20px; border-radius:16px; border:1px solid var(--border-color); box-shadow:0 4px 15px rgba(0,0,0,0.04); display:flex; justify-content:space-between; align-items:center; cursor:pointer;">
                    <div style="display:flex; align-items:center; gap:15px;">
                        <div style="background:rgba(59, 130, 246, 0.1); width:45px; height:45px; border-radius:12px; display:flex; align-items:center; justify-content:center; color:#3b82f6; font-size:18px;"><i class="fas fa-user"></i></div>
                        <span style="font-size:15px; font-weight:600; color:var(--text-main);">Profile Details</span>
                    </div>
                    <i class="fas fa-chevron-right" style="color:var(--text-muted);"></i>
                </button>
                
                <button onclick="document.getElementById('m-att').style.display='flex'" style="width:100%; background:var(--bg-card); padding:16px 20px; border-radius:16px; border:1px solid var(--border-color); box-shadow:0 4px 15px rgba(0,0,0,0.04); display:flex; justify-content:space-between; align-items:center; cursor:pointer;">
                    <div style="display:flex; align-items:center; gap:15px;">
                        <div style="background:rgba(168, 85, 247, 0.1); width:45px; height:45px; border-radius:12px; display:flex; align-items:center; justify-content:center; color:#a855f7; font-size:18px;"><i class="fas fa-calendar-check"></i></div>
                        <span style="font-size:15px; font-weight:600; color:var(--text-main);">Attendance History</span>
                    </div>
                    <i class="fas fa-chevron-right" style="color:var(--text-muted);"></i>
                </button>
                
                <button onclick="document.getElementById('m-pay').style.display='flex'" style="width:100%; background:var(--bg-card); padding:16px 20px; border-radius:16px; border:1px solid var(--border-color); box-shadow:0 4px 15px rgba(0,0,0,0.04); display:flex; justify-content:space-between; align-items:center; cursor:pointer;">
                    <div style="display:flex; align-items:center; gap:15px;">
                        <div style="background:rgba(34, 197, 94, 0.1); width:45px; height:45px; border-radius:12px; display:flex; align-items:center; justify-content:center; color:#22c55e; font-size:18px;"><i class="fas fa-receipt"></i></div>
                        <span style="font-size:15px; font-weight:600; color:var(--text-main);">Payment History</span>
                    </div>
                    <i class="fas fa-chevron-right" style="color:var(--text-muted);"></i>
                </button>
            </div>

            ${dueHtml}
            ${accessoryDuesHtml}

            <div style="margin-top: 10px;">
                <h4 style="margin:0 0 15px 5px; color:var(--text-main); font-size:16px;"><i class="fas fa-book-open" style="color:var(--primary); margin-right:5px;"></i> My Study Materials</h4>
                <div class="scroller-box" style="background:var(--bg-card); border-radius:16px; padding:15px; border:1px solid var(--border-color); box-shadow:0 4px 15px rgba(0,0,0,0.04);">${materialsHtml}</div>
            </div>
        </div>

        <!-- 🟢 Teacher Modal (Theme Adaptive & Compact Size) -->
        <div id="m-teacher" class="modal-portal">
            <div class="modal-content-portal" style="padding: 15px 20px; border-radius: 20px; background: var(--bg-card); width: 90%; max-width: 350px; box-shadow: 0 10px 25px rgba(0,0,0,0.15); box-sizing: border-box; border: 1px solid var(--border-color);">
                
                <!-- Header -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <h3 style="margin: 0; color: var(--text-main); font-size: 16px; font-weight: 900; font-family: 'Poppins', sans-serif;">Teacher Details</h3>
                    <div onclick="document.getElementById('m-teacher').style.display='none'" style="background: var(--bg-input); color: var(--text-muted); width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 14px; font-weight: bold; transition: 0.2s; border: 1px solid var(--border-color);">
                        <i class="fas fa-times"></i>
                    </div>
                </div>
                <!-- Theme Colored Separator Line -->
                <div style="height: 2px; background: var(--primary); width: 100%; margin-bottom: 15px; border-radius: 2px; opacity: 0.4;"></div>

                <!-- Profile Image / Icon -->
                <div style="text-align: center;">
                    <div style="background: var(--bg-input); width: 60px; height: 60px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: var(--primary); font-size: 28px; margin: 0 auto 10px auto; border: 2px solid var(--border-color);">
                        <i class="fas fa-user-tie"></i>
                    </div>
                    <h2 style="margin: 0 0 3px 0; color: var(--text-main); font-size: 18px; font-weight: 900; font-family: 'Poppins', sans-serif; letter-spacing: 0.5px;">Srikanta Banerjee</h2>
                    <p style="margin: 0; color: var(--text-muted); font-size: 12px; font-weight: 700;">Owner & Instructor</p>
                </div>

                <!-- Details Card -->
                <div style="margin-top: 15px; background: var(--bg-body); padding: 12px 15px; border-radius: 12px; border: 1px dashed var(--primary); text-align: left;">
                    
                    <!-- Address -->
                    <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px;">
                        <i class="fas fa-map-marker-alt" style="color: var(--danger); font-size: 15px; margin-top: 3px; width: 20px; text-align: center;"></i> 
                        <div>
                            <div style="font-weight: 900; color: var(--text-main); font-size: 13px; margin-bottom: 2px;">Address:</div>
                            <div style="color: var(--text-muted); font-size: 12px; line-height: 1.4; font-weight: 500;">Moyna, Nabagram,<br>Purba Bardhaman</div>
                        </div>
                    </div>

                    <!-- Contact -->
                    <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px;">
                        <i class="fas fa-phone-alt" style="color: var(--success); font-size: 15px; margin-top: 3px; width: 20px; text-align: center;"></i> 
                        <div>
                            <div style="font-weight: 900; color: var(--text-main); font-size: 13px; margin-bottom: 2px;">Contact:</div>
                            <div style="color: var(--text-muted); font-size: 12px; font-weight: 500;">7001471235 / 9475311199</div>
                        </div>
                    </div>

                    <!-- Classes -->
                    <div style="display: flex; align-items: flex-start; gap: 10px;">
                        <i class="fas fa-music" style="color: var(--primary); font-size: 15px; margin-top: 3px; width: 20px; text-align: center;"></i> 
                        <div>
                            <div style="font-weight: 900; color: var(--text-main); font-size: 13px; margin-bottom: 2px;">Classes:</div>
                            <div style="color: var(--text-muted); font-size: 12px; line-height: 1.4; font-weight: 500;">Guitar, Bass Guitar, Piano,<br>Keyboard, Violin, Mandolin</div>
                        </div>
                    </div>

                </div>
            </div>
        </div>                   
        
        <div id="m-profile" class="modal-portal"><div class="modal-content-portal">
            <div class="close-btn" onclick="document.getElementById('m-profile').style.display='none'">&times;</div>
            <h3 style="margin-top:5px; color:var(--text-main); font-size:18px; border-bottom:2px solid var(--border-color); padding-bottom:10px;">Profile Details</h3>
            <div class="scroller-box" style="font-size: 14px; color: var(--text-muted);">
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">Name:</span> <span style="color:var(--text-main); font-weight:700; text-align:right; max-width:65%;">${s.name || 'N/A'}</span>
                </div>
                ${(s.gender && String(s.gender).trim() !== '') ? `
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">Gender:</span> <span style="color:var(--text-main);">${s.gender}</span>
                </div>` : ''}
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">Joining Date:</span> <span style="color:var(--text-main);">${s.joining_date ? new Date(s.joining_date).toLocaleDateString('en-IN') : 'N/A'}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">ID No:</span> <span style="color:var(--primary); font-weight:700;">#${s.serial_no}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">Class:</span> <span style="color:var(--text-main);">${s.class || 'N/A'}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">Fee Amount:</span> 
                    <span style="color:var(--success); font-weight:700;">
                        ₹${s.fee_amount || 500} 
                        <span style="font-size:11px; color:var(--text-muted); font-weight:500;">
                            ${s.fee_type === 'per_class' ? '/ Class' : '/ Month'}
                        </span>
                    </span>
                </div>
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">Phone:</span> <span style="color:var(--text-main); text-align: right;">${(s.phone && s.altPhone) ? s.phone + ', ' + s.altPhone : (s.phone || s.altPhone || 'N/A')}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding: 10px 0; border-bottom: 1px dashed var(--border-color);">
                    <span style="font-weight:600;">DOB:</span> <span style="color:var(--text-main);">${s.dob ? new Date(s.dob).toLocaleDateString('en-IN') : 'N/A'}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding: 10px 0;">
                    <span style="font-weight:600;">Address:</span> <span style="text-align: right; max-width: 60%; color:var(--text-main);">${s.address || 'N/A'}</span>
                </div>
            </div>
        </div></div>

        <div id="m-att" class="modal-portal"><div class="modal-content-portal">
            <div class="close-btn" onclick="document.getElementById('m-att').style.display='none'">&times;</div>
            <h3 style="margin-top:5px; color:var(--text-main); font-size:18px; border-bottom:2px solid var(--border-color); padding-bottom:10px;">Attendance History</h3>
            <div style="margin-bottom: 15px;">${getPastInactivePeriodsHtml(s)}</div>
            <div class="scroller-box">${attHtml}</div>
        </div></div>

        <div id="m-pay" class="modal-portal"><div class="modal-content-portal">
            <div class="close-btn" onclick="document.getElementById('m-pay').style.display='none'">&times;</div>
            <h3 style="margin-top:5px; color:var(--text-main); font-size:18px; border-bottom:2px solid var(--border-color); padding-bottom:10px;">Payment History</h3>
            <div class="scroller-box">${paidHtml}</div>
        </div></div>

        <div style="position:fixed; bottom:0; left:0; width:100%; background:var(--bg-card); padding:10px 0; display:flex; justify-content: space-evenly; align-items: center; box-shadow:0 -5px 20px rgba(0,0,0,0.08); border-radius:24px 24px 0 0; box-sizing:border-box; z-index: 99999;">
            
            <!-- Teacher (Default Primary Color) -->
            <div onclick="document.getElementById('m-teacher').style.display='flex'" style="display:flex; flex-direction:column; align-items:center; gap:5px; cursor:pointer; color: var(--primary); flex: 1;">
                <i class="fas fa-user-tie" style="font-size:22px;"></i>
                <span style="font-size:12px; font-weight:700;">Teacher</span>
            </div>
            
            <!-- QR Code (Deep Blue) -->
            <div onclick="showStudentPortalQR('${studentViewId}')" style="display:flex; flex-direction:column; align-items:center; gap:5px; cursor:pointer; color: #1e40af; flex: 1;">
                <i class="fas fa-qrcode" style="font-size:22px;"></i>
                <span style="font-size:12px; font-weight:700;">QR Code</span>
            </div>
            
            <!-- Product (Green) -->
            <div onclick="window.showStudentProducts()" style="display:flex; flex-direction:column; align-items:center; gap:5px; cursor:pointer; color: #10b981; flex: 1;">
                <i class="fas fa-shopping-bag" style="font-size:22px;"></i>
                <span style="font-size:12px; font-weight:700;">Product</span>
            </div>
            
            <!-- Help (Yellow) -->
            <div onclick="showHelpOptions()" style="display:flex; flex-direction:column; align-items:center; gap:5px; cursor:pointer; color: #f59e0b; flex: 1;">
                <i class="fas fa-question-circle" style="font-size:22px;"></i>
                <span style="font-size:12px; font-weight:700;">Help</span>
            </div>
            
            <!-- Log Out (Red) -->
            <div onclick="studentPortalLogout('${studentViewId}')" style="display:flex; flex-direction:column; align-items:center; gap:5px; cursor:pointer; color: var(--danger); flex: 1;">
                <i class="fas fa-sign-out-alt" style="font-size:22px;"></i>
                <span style="font-size:12px; font-weight:700;">Log Out</span>
            </div>
            
        </div>
    </div>
`;

setTimeout(() => { renderPracticeHistoryPortal(s); }, 500);
// 🟢 এক্সাম চেক করা হচ্ছে
setTimeout(() => { 
    window.checkPendingExams(s, managerUid); 
}, 800);
// 🟢 Auto Slider Logic (4 seconds)
setTimeout(() => {
    let currentSlide = 0;
    const slides = document.querySelectorAll('.portal-product-slide');
    if(slides.length > 1) {
        setInterval(() => {
            slides[currentSlide].style.display = 'none';
            currentSlide = (currentSlide + 1) % slides.length;
            slides[currentSlide].style.display = 'flex';
            
            // রিস্টার্ট অ্যানিমেশন
            slides[currentSlide].style.animation = 'none';
            void slides[currentSlide].offsetWidth; 
            slides[currentSlide].style.animation = 'slideInRight 0.5s ease-out';
        }, 4000); // 4 সেকেন্ড পর পর ঘুরবে
    }
}, 600);
listenForLiveClassesStudent(managerUid, studentViewId);

        // 🟢 NEW: Security - Disable Copy, Selection, and Right-Click in Student Portal
        document.body.style.userSelect = 'none';
        document.body.style.webkitUserSelect = 'none';
        document.body.style.webkitTouchCallout = 'none'; // মোবাইলে লং-প্রেস মেনু বন্ধ করবে
        
        // রাইট-ক্লিক মেনু বন্ধ করা
        document.addEventListener('contextmenu', function(e) {
            e.preventDefault();
        });
        
        // কীবোর্ড বা শর্টকাট দিয়ে কপি করা বন্ধ করা
        document.addEventListener('copy', function(e) {
            e.preventDefault();
        });
        
        // পোর্টালে থাকা সমস্ত ছবিতে ক্লিক বা লং-প্রেস বন্ধ করা
        const allImages = document.querySelectorAll('img');
        allImages.forEach(img => {
            img.style.pointerEvents = 'none';
        });
                            } else {
                                document.body.innerHTML = `<div style="display:flex; height:100vh; align-items:center; justify-content:center; flex-direction:column; background:#f8fafc;"><h2 style="color:#ef4444;">Profile Hidden</h2><p>Contact manager to enable access.</p><button onclick="studentPortalLogout('${studentViewId}')" style="padding:10px 20px; background:#1e293b; color:#fff; border:none; border-radius:8px;">Go Back</button></div>`;
                            }
                        } else {
                            document.body.innerHTML = `<div style="display:flex; height:100vh; align-items:center; justify-content:center; flex-direction:column; background:#f8fafc;"><h2 style="color:#ef4444;">Student not found.</h2><button onclick="studentPortalLogout('${studentViewId}')" style="padding:10px 20px; background:#1e293b; color:#fff; border:none; border-radius:8px;">Go Back</button></div>`;
                        }
                    } catch(e) { 
                        console.error(e); 
                        document.body.innerHTML = `<div style="display:flex; height:100vh; align-items:center; justify-content:center; flex-direction:column; background:#f8fafc;"><h2 style="color:#ef4444;">Connection Error</h2><button onclick="window.location.reload();" style="padding:10px 20px; background:#1e293b; color:#fff; border:none; border-radius:8px;">Retry</button></div>`;
                    }
                }

                if (localStorage.getItem(`verified_student_${studentViewId}`) === 'true') {
                    renderStudentPortal();
                } else {
                    const vOverlay = document.createElement('div');
                    vOverlay.style.cssText = "position:fixed; top:0; left:0; width:100%; height:100%; background:linear-gradient(135deg, #4f46e5, #7c3aed); z-index:10000; display:flex; align-items:center; justify-content:center;";
                    vOverlay.innerHTML = `
                        <div style="background:#fff; padding:35px 25px; border-radius:24px; width:85%; max-width:350px; text-align:center; box-shadow:0 20px 40px rgba(0,0,0,0.2);">
                            <div style="background:#eff6ff; width:60px; height:60px; border-radius:50%; display:flex; align-items:center; justify-content:center; margin:0 auto 15px auto;">
                                <i class="fas fa-user-graduate" style="color:#4f46e5; font-size:24px;"></i>
                            </div>
                            <h3 style="margin-bottom:5px; color:#1e293b; font-family:'Poppins', sans-serif;">Student Login</h3>
                            <p style="font-size:13px; color:#64748b; margin-bottom:25px;">Verify your identity to continue</p>
                            
                            <div style="text-align:left; margin-bottom:15px;">
                                <label style="font-size:12px; font-weight:600; color:#475569; margin-left:5px;">Phone Number</label>
                                <input type="tel" id="v_phone" placeholder="e.g. 9876543210" style="width:100%; padding:12px; margin-top:5px; border:2px solid #e2e8f0; border-radius:12px; box-sizing:border-box; outline:none; font-weight:bold;">
                            </div>
                            <div style="text-align:left; margin-bottom:25px;">
                                <label style="font-size:12px; font-weight:600; color:#475569; margin-left:5px;">Date of Birth</label>
                                <input type="date" id="v_dob" style="width:100%; padding:12px; margin-top:5px; border:2px solid #e2e8f0; border-radius:12px; box-sizing:border-box; outline:none; font-weight:bold;">
                            </div>
                            
                            <button id="v_btn" style="width:100%; padding:14px; background:#4f46e5; color:#fff; border:none; border-radius:12px; font-weight:bold; font-size:16px; cursor:pointer; box-shadow:0 4px 12px rgba(79, 70, 229, 0.3);">Access Portal <i class="fas fa-arrow-right" style="margin-left:5px;"></i></button>
                            <p id="v_err" style="color:#ef4444; font-size:12px; margin-top:15px; display:none; background:#fef2f2; padding:8px; border-radius:8px;"></p>
                        </div>`;
                    document.body.appendChild(vOverlay);
                    
                    document.getElementById('v_btn').onclick = async function() {
                        const ph = document.getElementById('v_phone').value.trim();
                        const dob = document.getElementById('v_dob').value;
                        const err = document.getElementById('v_err');
                        const btn = document.getElementById('v_btn');
                        
                        if(!ph || !dob) { err.textContent = "Please fill all fields"; err.style.display='block'; return; }
                        
                        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Checking...';
                        btn.disabled = true;
                        
                        try {
                            const sDoc = await db.collection('music_classes').doc(managerUid).collection('students').doc(studentViewId).get();
                            if(sDoc.exists && sDoc.data().phone === ph && sDoc.data().dob === dob) {
                                localStorage.setItem(`verified_student_${studentViewId}`, 'true');
                                vOverlay.remove();
                                renderStudentPortal();
                            } else { 
                                err.textContent = "Incorrect details. Try again."; 
                                err.style.display='block'; 
                                btn.innerHTML = 'Access Portal <i class="fas fa-arrow-right"></i>';
                                btn.disabled = false;
                            }
                        } catch(e) {
                            err.textContent = "Network error. Check internet."; 
                            err.style.display='block';
                            btn.innerHTML = 'Access Portal <i class="fas fa-arrow-right"></i>';
                            btn.disabled = false;
                        }
                    };
                }
                return; 
            }
            auth.onAuthStateChanged(async (user) => {
            const loginOverlay = document.getElementById('loginOverlay');
            const userDisplay = document.getElementById('currentUserDisplay');

            // 🟢 NEW: চেক করা হচ্ছে এটি স্টুডেন্ট পোর্টাল কিনা (URL বা LocalStorage থেকে)
            const urlParams = new URLSearchParams(window.location.search);
            const isStudentPortal = urlParams.get('student') && urlParams.get('manager');
            const savedStudent = localStorage.getItem('saved_student_id');
            const savedManager = localStorage.getItem('saved_manager_id');

            // যদি স্টুডেন্ট পোর্টাল হয় (বা ব্রাউজারে স্টুডেন্ট সেভ থাকে), তবে ম্যানেজার লগইন স্ক্রিন লুকিয়ে ফেলবে
            if (isStudentPortal || (savedStudent && savedManager)) {
                if(loginOverlay) loginOverlay.style.display = 'none';
                return; 
            }

            // ম্যানেজার লগইন চেক
            if (user) {
                console.log("Logged in:", user.email);
                if(userDisplay) userDisplay.textContent = `User: ${user.email}`;
                
                loginOverlay.style.display = 'none';
                if(document.getElementById('initialLoader')) document.getElementById('initialLoader').style.display = 'none';
                DOC_ID = user.uid; 

                await syncOldDataToFirebase();
                await loadInstituteLogo();
                await loadAuthSignature();

                secureAction(() => { 
                    initApp(); 
                    startClock(); 
                }, true);

            } else {
                console.log("No user.");
                if(document.getElementById('initialLoader')) document.getElementById('initialLoader').style.display = 'none';
                loginOverlay.style.display = 'flex';
                document.getElementById('securityOverlay').style.display = 'none';
            }
        });
        });

window.showHelpOptions = function() {
            Swal.fire({
                title: 'Contact Teacher',
                text: 'How would you like to connect?',
                showConfirmButton: false,
                showCloseButton: true,
                allowOutsideClick: false,
        allowEscapeKey: false,
                html: `
                    <div style="display:flex; flex-direction:column; gap:10px; margin-top:15px;">
                        <a href="tel:7001471235" style="background:#3b82f6; color:white; padding:12px; border-radius:8px; text-decoration:none; font-weight:bold; font-size:15px;">
                            <i class="fas fa-phone-alt"></i> Call Now
                        </a>
                        <a href="https://wa.me/917001471235" target="_blank" style="background:#25D366; color:white; padding:12px; border-radius:8px; text-decoration:none; font-weight:bold; font-size:15px;">
                            <i class="fab fa-whatsapp"></i> WhatsApp
                        </a>
                        <a href="sms:7001471235" style="background:#f59e0b; color:white; padding:12px; border-radius:8px; text-decoration:none; font-weight:bold; font-size:15px;">
                            <i class="fas fa-sms"></i> Send SMS
                        </a>
                    </div>
                `
            });
        };
        function handleLogin() {
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            const errorMsg = document.getElementById('loginError');

            if (!email || !password) {
                errorMsg.textContent = "Email and password required!";
                errorMsg.style.display = 'block';
                return;
            }

            const loginBtn = document.querySelector('#loginOverlay button');
            const originalText = loginBtn.innerHTML;
            loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Checking...';

            auth.signInWithEmailAndPassword(email, password)
                .then((userCredential) => {})
                .catch((error) => {
                    console.error(error);
                    errorMsg.textContent = "Error: " + error.message;
                    errorMsg.style.display = 'block';
                    loginBtn.innerHTML = originalText;
                });
        }

        function handleLogout() {
            Swal.fire({
                title: 'Logout?',
                text: "You need internet to login again.",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                confirmButtonText: 'Yes, Logout'
            }).then((result) => {
                if (result.isConfirmed) {
                    auth.signOut().then(() => {
                        window.location.reload();
                    });
                }
            });
        }

window.loadTheme = function() {
    // অটো থিম চালু আছে কিনা চেক করা (ডিফল্ট: true)
    let isAutoTheme = localStorage.getItem('auto_theme_enabled');
    if (isAutoTheme === null) {
        isAutoTheme = 'true';
        localStorage.setItem('auto_theme_enabled', 'true');
    }

    let themeToApply = 'light';

    if (isAutoTheme === 'true') {
        // 🟢 আপনার দেওয়া রুটিন অনুযায়ী ৭ দিনের ৭টি থিম
        // [রবিবার, সোমবার, মঙ্গলবার, বুধবার, বৃহস্পতিবার, শুক্রবার, শনিবার]
        const themes = ['dark', 'light', 'green', 'orange-red', 'blue', 'magenta', 'purple-dark'];
        const today = new Date().getDay(); // রবিবার(0) থেকে শনিবার(6)
        themeToApply = themes[today];
    } else {
        // 🔴 ম্যানুয়াল থিম: যদি অটো থিম অফ থাকে
        themeToApply = localStorage.getItem('app_theme') || 'light';
    }

    // থিম অ্যাপ্লাই করা
    document.body.setAttribute('data-theme', themeToApply);
    
    
    // ম্যানেজার অ্যাপের সেটিংস বাটনের টেক্সট আপডেট
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
        let themeNameDisplay = themeToApply.charAt(0).toUpperCase() + themeToApply.slice(1);
        btn.innerHTML = `<i class="fas fa-palette"></i> ${isAutoTheme === 'true' ? 'Auto Theme ('+themeNameDisplay+')' : 'Choose Theme'}`;
    }
};

        let isPhotoDeletedInEdit = false;

        function removeEditPhoto() {
            document.getElementById('editPhotoPreview').src = 'https://via.placeholder.com/100?text=No+Photo';
            currentEditPhotoBase64 = null; 
            isPhotoDeletedInEdit = true;
        }

        async function loadStudentsFromSubCollection() {
            try {
                const snapshot = await db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').get();
                if (snapshot.empty) return [];
                return snapshot.docs.map(doc => doc.data());
            } catch (error) {
                console.error("Error loading students:", error);
                return [];
            }
        }

       window.globalPracticeLogs = [];
        window.fetchPracticeLogs = async function() {
            const user = firebase.auth().currentUser;
            if(user) {
                try {
                    // 🟢 সব মাসের প্র্যাকটিস লগ একসাথে টেনে আনা হচ্ছে
                    const snap = await db.collection(COLLECTION_NAME).doc(user.uid).collection('practice_logs').get();
                    window.globalPracticeLogs = [];
                    snap.forEach(doc => {
                        if (doc.data().records) {
                            window.globalPracticeLogs = window.globalPracticeLogs.concat(doc.data().records);
                        }
                    });
                    window.globalPracticeLogs.sort((a,b) => b.id - a.id);
                } catch(e) { console.error(e); }
            }
        };

window.getTodaySaleDateStr = function() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

async function initApp() { 
    await window.fetchPracticeLogs();
    await window.fetchSalesData();
    const now = new Date();
            document.getElementById('attendanceDate').valueAsDate = now;
            const saleDateInput = document.getElementById('saleDate');
            if (saleDateInput) saleDateInput.value = window.getTodaySaleDateStr();
            document.getElementById('attendanceTime').value = now.toLocaleTimeString('en-GB', {hour: '2-digit', minute:'2-digit'});
            
// বর্তমান মাস 
            const currentMonthStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}`; 
            
            // আগের মাস (বাগ ফিক্সড লজিক)
            const prevDate = new Date(now.getFullYear(), now.getMonth(), 1); // প্রথমে মাসের ১ তারিখ ধরা হলো
            prevDate.setMonth(prevDate.getMonth() - 1); // এরপর ১ মাস পেছানো হলো
            const prevMonthStr = `${prevDate.getFullYear()}-${(prevDate.getMonth() + 1).toString().padStart(2, '0')}`;

            // বিভিন্ন ইনপুটে ডেটা সেট করা
            document.getElementById('feeMonth').value = currentMonthStr; 
            document.getElementById('reportMonth').value = currentMonthStr; 
            document.getElementById('reportYear').value = now.getFullYear(); 
            document.getElementById('idCardIssueDate').valueAsDate = now; 
            document.getElementById('analyticsYear').value = now.getFullYear(); 
            document.getElementById('compMonth1').value = prevMonthStr;
            document.getElementById('compMonth2').value = currentMonthStr;

            toggleReportInputs(); 

            try {
                let loadedStudents = await loadStudentsFromSubCollection();

                if (loadedStudents.length === 0) {
                    const legacyStudents = await dbGet('students');
                    if (legacyStudents && Array.isArray(legacyStudents) && legacyStudents.length > 0) {
                        console.log("Found legacy data, migrating...");
                        loadedStudents = legacyStudents.map(migrateStudentData);
                        
                        loadedStudents.forEach(st => {
                             db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(st.id)).set(st);
                        });
                    }
                }

                // প্রথমে পুরনো ডেটা ফেচ করা হচ্ছে মাইগ্রেশনের জন্য
                const [aDataOld, fDataOld, rData, scData, gmData, sData] = await Promise.all([
                    dbGet('attendance'),
                    dbGet('fees'),
                    dbGet('reminders'),
                    dbGet('studentSerialCounter'),
                    dbGet('globalMaterials'),
                    dbGet('stockData')
                ]);

                students = loadedStudents || []; 
                
                // 🟢 Manager-এর জন্য গ্লোবাল প্র্যাকটিস লগ সিঙ্ক (Two-way Sync for Leaderboard Fix)
                let needsPlogSync = false;
                
                // ১. সমস্ত পুরনো লগগুলোকে গ্লোবাল পুলে (pLogs) পাঠানো হচ্ছে
                students.forEach(st => {
                    if (st.practice_log && st.practice_log.length > 0) {
                        st.practice_log.forEach(l => {
                            if (!window.globalPracticeLogs.some(gl => String(gl.id) === String(l.id))) {
                                window.globalPracticeLogs.push({...l, studentId: st.id, studentName: st.name});
                                needsPlogSync = true;
                            }
                        });
                    }
                });

                // ২. গ্লোবাল লগগুলোকে আবার স্টুডেন্টদের প্রোফাইলে আপডেট করা হচ্ছে
                if (window.globalPracticeLogs && window.globalPracticeLogs.length > 0) {
                    window.globalPracticeLogs.forEach(log => {
                        let s = students.find(st => String(st.id) === String(log.studentId));
                        if (s) {
                            if (!s.practice_log) s.practice_log = [];
                            if (!s.practice_log.some(l => String(l.id) === String(log.id))) {
                                s.practice_log.push(log);
                            }
                        }
                    });
                    students.forEach(s => {
                        if (s.practice_log) s.practice_log.sort((a,b) => b.id - a.id);
                    });
                }

                // ৩. যদি পুরনো কোনো লগ নতুন করে সিঙ্ক হয়ে থাকে (বা ব্যাকআপ রিস্টোর হয়), তবে তা মাস অনুযায়ী ফায়ারবেসে সেভ করা
                const currentUser = firebase.auth().currentUser;
                if (needsPlogSync && currentUser) {
                    let monthlyLogs = {};
                    window.globalPracticeLogs.forEach(log => {
                        // লগের তারিখ থেকে মাস বের করা হচ্ছে
                        let logMonthStr = `${new Date().getFullYear()}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}`; 
                        if(log.date) {
                            const parts = log.date.split('/');
                            if (parts.length === 3) logMonthStr = `${parts[2]}-${parts[1].padStart(2,'0')}`;
                        }
                        if(!monthlyLogs[logMonthStr]) monthlyLogs[logMonthStr] = [];
                        monthlyLogs[logMonthStr].push(log);
                    });

                    // আলাদা আলাদা মাসের ফোল্ডারে ডেটাগুলো সেভ করে দেওয়া হচ্ছে
                    Object.keys(monthlyLogs).forEach(mStr => {
                        db.collection(COLLECTION_NAME).doc(DOC_ID).collection('practice_logs').doc(mStr).set({
                            records: monthlyLogs[mStr]
                        }, { merge: true }).catch(e => console.log(e));
                    });
                }

                attendance = {}; 
                fees = {}; 
                
                const user = firebase.auth().currentUser;
                const targetUid = new URLSearchParams(window.location.search).get('manager') || (user ? user.uid : DOC_ID);

                // 🟢 সাব-কালেকশন থেকে সমস্ত বছরের ডেটা লোড করা
                const attSnap = await db.collection(COLLECTION_NAME).doc(targetUid).collection('attendance').get();
                attSnap.forEach(doc => { if(doc.data().records) Object.assign(attendance, doc.data().records); });

                const feeSnap = await db.collection(COLLECTION_NAME).doc(targetUid).collection('fees').get();
                feeSnap.forEach(doc => { if(doc.data().records) Object.assign(fees, doc.data().records); });
                
                // 🟢 অটো-মাইগ্রেশন: পুরনো মেইন ডকুমেন্টে ডেটা থাকলে, সেটা সাব-কালেকশনে পাঠিয়ে ডিলিট করে দেবে
                let needsMigration = false;
                if(aDataOld && Object.keys(aDataOld).length > 0) { Object.assign(attendance, aDataOld); needsMigration = true; }
                if(fDataOld && Object.keys(fDataOld).length > 0) { Object.assign(fees, fDataOld); needsMigration = true; }
                
                if(needsMigration && user && !new URLSearchParams(window.location.search).get('manager')) {
                    await window.syncAttendanceToFirebase();
                    await window.syncFeesToFirebase();
                    await db.collection(COLLECTION_NAME).doc(user.uid).update({
                        attendance: firebase.firestore.FieldValue.delete(),
                        fees: firebase.firestore.FieldValue.delete()
                    }).catch(e => console.log(e));
                }

                reminders = rData || []; 
                window.stockInventory = sData || [];
                window.renderInventoryDropdown();
                globalMaterials = gmData || [];
                studentSerialCounter = parseInt(scData) || (students.length > 0 ? students.length + 1 : 1); 
                
                loadAllData();
            } catch(e) {
                console.error("Init Error:", e);
                if(!students) students = [];
                if(!attendance) attendance = {};
            }

            document.getElementById('attendanceDate').addEventListener('change', renderAttendance); 
            document.getElementById('feeMonth').addEventListener('change', renderFees); 
            
            comparePeriods(); 
            updateYearlyChart();
        }

        const INSTITUTE_NAME = "Guitar, Bass Guitar, Piano, Keyboard, Violin, Mandolin Classes"; 
        const MY_NAME = "Srikanta Banerjee"; 
        const DEFAULT_FEE = 500, DUE_DATE = 10; 
        
        let students = [], attendance = {}, fees = {}, reminders = [], globalMaterials = [], studentSerialCounter = 1; 
        let financeChartInstance = null; 
        let instituteLogo = null; 
        let authorizedSignature = null;
        let analyticsChartInstance = null; 
        let currentlyViewingStudentId = null; 
        let currentStudentView = 'active'; 
        let html5QrcodeScanner = null;
        
        let dismissedBirthdays = JSON.parse(localStorage.getItem('dismissedBirthdays')) || [];
// 🟢 SUPER FAST: Future Date Inactive Logic (Time Machine)
window.isStudentCurrentlyActive = function(student, targetDateStr = null) {
    if (!student) return false;
    if (!student.status || !student.status.history || student.status.history.length === 0) {
        return student.status?.isActive !== false;
    }
    
    let targetTime = targetDateStr ? new Date(targetDateStr).getTime() : Date.now();
    let joinTime = new Date(student.joining_date).getTime();
    if (targetTime < joinTime) return false;
    
    let currentStatus = 'Active'; 
    let latestHistoryTime = 0;
    
    // 🚀 কোনো sort() ব্যবহার না করে সবচেয়ে ফাস্ট লুপ
    for (let i = 0; i < student.status.history.length; i++) {
        let hTime = new Date(student.status.history[i].date).getTime();
        
        // টার্গেট ডেটের আগে সর্বশেষ যে স্ট্যাটাস ছিল, সেটাই ধরবে
        if (hTime <= targetTime && hTime >= latestHistoryTime) {
            latestHistoryTime = hTime;
            currentStatus = student.status.history[i].status; 
        }
    }
    return currentStatus === 'Active';
};
        
        async function saveInstituteLogo(input) { const file = input.files[0]; if (file) { const reader = new FileReader(); reader.onload = function(e) { const img = new Image(); img.onload = async function() { const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d'); const maxWidth = 200; const scaleSize = maxWidth / img.width; canvas.width = maxWidth; canvas.height = img.height * scaleSize; ctx.drawImage(img, 0, 0, canvas.width, canvas.height); const logoBase64 = canvas.toDataURL('image/jpeg', 0.8); await dbSet('instituteLogo', logoBase64); await loadInstituteLogo(); Swal.fire('Success', 'Logo saved!', 'success'); }; img.src = e.target.result; }; reader.readAsDataURL(file); } }
        async function loadInstituteLogo() { instituteLogo = await dbGet('instituteLogo'); const img = document.getElementById('logoPreview'); const headerLogo = document.getElementById('headerLogo'); const btn = document.getElementById('removeLogoBtn'); if (instituteLogo) { img.src = instituteLogo; img.style.display = 'block'; btn.style.display = 'inline-block'; headerLogo.src = instituteLogo; headerLogo.style.display = 'block'; } else { img.style.display = 'none'; btn.style.display = 'none'; headerLogo.style.display = 'none'; } }
        async function removeLogo() { await dbDelete('instituteLogo'); instituteLogo = null; await loadInstituteLogo(); }
        async function saveAuthSignature(input) { const file = input.files[0]; if (file) { const reader = new FileReader(); reader.onload = function(e) { const img = new Image(); img.onload = async function() { const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d'); const maxWidth = 150; const scaleSize = maxWidth / img.width; canvas.width = maxWidth; canvas.height = img.height * scaleSize; ctx.drawImage(img, 0, 0, canvas.width, canvas.height); const sigBase64 = canvas.toDataURL('image/png'); await dbSet('authorizedSignature', sigBase64); await loadAuthSignature(); Swal.fire('Success', 'Signature saved!', 'success'); }; img.src = e.target.result; }; reader.readAsDataURL(file); } }
        async function loadAuthSignature() { authorizedSignature = await dbGet('authorizedSignature'); const img = document.getElementById('authSigPreview'); const btn = document.getElementById('removeAuthSigBtn'); if (authorizedSignature) { img.src = authorizedSignature; img.style.display = 'block'; btn.style.display = 'inline-block'; } else { img.style.display = 'none'; btn.style.display = 'none'; } }
        async function removeAuthSignature() { await dbDelete('authorizedSignature'); authorizedSignature = null; await loadAuthSignature(); }
        
        /* SIGNATURE PAD LOGIC */
        let signaturePad = null;
        let isDrawing = false;
        let currentStudentSignature = null;
        let sigRotation = 0;

        function openSignatureModal() {
            const modal = document.getElementById('signatureModal');
            modal.style.display = 'flex';
            
            const canvas = document.getElementById('sigCanvas');
            const wrapper = document.getElementById('sigWrapper');
            
            canvas.width = wrapper.clientWidth - 40;
            canvas.height = wrapper.clientHeight - 40;
            
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = "#000";
            ctx.lineWidth = 3;
            ctx.lineCap = "round";

            sigRotation = 0;
            document.querySelector('.sig-canvas-box').style.transform = `rotate(0deg)`;

            canvas.addEventListener('mousedown', startDraw);
            canvas.addEventListener('mousemove', draw);
            canvas.addEventListener('mouseup', stopDraw);
            canvas.addEventListener('touchstart', startDraw, {passive: false});
            canvas.addEventListener('touchmove', draw, {passive: false});
            canvas.addEventListener('touchend', stopDraw);
        }

        function closeSignatureModal() {
            document.getElementById('signatureModal').style.display = 'none';
        }

        function startDraw(e) {
            isDrawing = true;
            draw(e);
            e.preventDefault(); 
        }

        function draw(e) {
            if (!isDrawing) return;
            const canvas = document.getElementById('sigCanvas');
            const ctx = canvas.getContext('2d');
            const rect = canvas.getBoundingClientRect();
            
            let x, y;
            if (e.type.includes('touch')) {
                x = e.touches[0].clientX - rect.left;
                y = e.touches[0].clientY - rect.top;
            } else {
                x = e.clientX - rect.left;
                y = e.clientY - rect.top;
            }

            ctx.lineTo(x, y);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x, y);
            e.preventDefault();
        }

        function stopDraw() {
            isDrawing = false;
            const canvas = document.getElementById('sigCanvas');
            const ctx = canvas.getContext('2d');
            ctx.beginPath();
        }

        function clearSignature() {
            const canvas = document.getElementById('sigCanvas');
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        function rotateSignaturePad() {
            sigRotation = (sigRotation + 90) % 360;
            document.querySelector('.sig-canvas-box').style.transform = `rotate(${sigRotation}deg)`;
        }

        function saveSignature() {
            const canvas = document.getElementById('sigCanvas');
            currentStudentSignature = canvas.toDataURL('image/png');
            document.getElementById('signatureStatus').style.display = 'block';
            closeSignatureModal();
            Swal.fire('Saved', 'Signature captured successfully.', 'success');
        }

        function getFeeCalculationStartDate(student) { return new Date(student.joining_date); }
        
        // 🟢 NEW: নির্দিষ্ট তারিখে স্টুডেন্ট অ্যাক্টিভ ছিল কিনা তা চেক করার ফাংশন
function isStudentActiveOnDate(student, targetDateStr) {
    if (!targetDateStr) return isStudentCurrentlyActive(student) !== false;
    
    const targetDate = new Date(targetDateStr);
    targetDate.setHours(23, 59, 59, 999); // দিনের শেষ সময় পর্যন্ত চেক
    
    const joinDate = new Date(student.joining_date);
    joinDate.setHours(0, 0, 0, 0);

    if (targetDate < joinDate) return false; // জয়েন করার আগের ডেট হলে দেখাবে না

    if (!student.status || !student.status.history || student.status.history.length === 0) {
        return isStudentCurrentlyActive(student) !== false;
    }

    // ইতিহাস (History) ডেট অনুযায়ী সাজিয়ে চেক করা
    const history = [...student.status.history].sort((a, b) => new Date(a.date) - new Date(b.date));
    let currentStatus = 'Active'; 

    for (let i = 0; i < history.length; i++) {
        const hDate = new Date(history[i].date);
        hDate.setHours(0, 0, 0, 0);
        if (hDate <= targetDate) {
            currentStatus = history[i].status; // টার্গেট ডেটের আগে কোনো পরিবর্তন হলে স্ট্যাটাস আপডেট হবে
        } else {
            break; // ভবিষ্যতের ইভেন্ট বাদ দেওয়া হলো
        }
    }
    return currentStatus === 'Active';
}
        // 🟢 SUPER FAST: Month Active Checker
function wasStudentActiveDuringMonth(student, monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    const monthStart = new Date(year, month - 1, 1).getTime();
    const monthEnd = new Date(year, month, 0, 23, 59, 59).getTime();
    const joinDate = new Date(student.joining_date).getTime();
    
    if (joinDate > monthEnd) return false;
    if (!student.status || !student.status.history || student.status.history.length === 0) {
        return student.status?.isActive !== false;
    }

    let statusAtStart = 'Active'; 
    let latestBeforeStart = 0;
    let changesInMonth = [];

    // 🚀 কোনো sort() ছাড়াই এক লুপে সব চেক করা হচ্ছে
    for (let i = 0; i < student.status.history.length; i++) { 
        let hTime = new Date(student.status.history[i].date).getTime();
        
        if (hTime < monthStart && hTime >= latestBeforeStart) { 
            latestBeforeStart = hTime;
            statusAtStart = student.status.history[i].status; 
        } else if (hTime >= monthStart && hTime <= monthEnd) {
            changesInMonth.push({ time: hTime, status: student.status.history[i].status, dateObj: student.status.history[i].date });
        }
    }
    
    if (changesInMonth.length === 0) { 
        return statusAtStart === 'Active'; 
    }
    
    // ওই মাসে সর্বশেষ পরিবর্তনটা খোঁজা
    let lastChange = changesInMonth[0];
    for(let i = 1; i < changesInMonth.length; i++){
        if(changesInMonth[i].time > lastChange.time) {
            lastChange = changesInMonth[i];
        }
    }
    
    if (lastChange.status === 'Inactive') { 
        return new Date(lastChange.dateObj).getDate() > 10; 
    } else { 
        return true; 
    }
}

        function checkGlobalDues(studentId) { 
    const s = students.find(x => x.id === studentId); 
    if (!s) return false; 
    const feeType = s.fee_type || 'monthly';
    const now = new Date();
    let iterDate = new Date(s.joining_date);
    if(isNaN(iterDate.getTime())) return false;
    iterDate.setDate(1);
    
    while (iterDate <= now) { 
        const y = iterDate.getFullYear(); 
        const m = iterDate.getMonth() + 1; 
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`; 
        
        if (wasStudentActiveDuringMonth(s, monthStr)) { 
            const isPaid = fees[monthStr]?.[studentId]?.status === 'paid';
            if (!isPaid) {
                const presentDays = window.getPresentCountForMonth(studentId, monthStr);
                const hasAttended = presentDays > 0;
                
                if (feeType === 'per_class') {
                    if (hasAttended) return true; // Per Class: শুধু ক্লাস করলেই ডিউ
                } else {
                    if (hasAttended || window.isPastDueDate(monthStr)) return true; // Monthly: ক্লাস করলে বা ১০ তারিখের পর ডিউ
                }
            }
        } 
        iterDate.setMonth(iterDate.getMonth() + 1); 
    } 
    return false; 
}

        function getDueMsg(student, month) { 
            const feePerMonth = student.fee_amount || DEFAULT_FEE; 
            const cls = student.class || 'Music'; 
            const dueMonthsArray = getDueMonthsList(student.id);

            if (dueMonthsArray.length > 1) {
                const totalDueAmount = dueMonthsArray.length * feePerMonth;
                const monthsStr = dueMonthsArray.join(", ");
                return `Dear ${student.name},\n\nThis is a friendly reminder that your total fee of ₹${totalDueAmount} for the months of [${monthsStr}] for your ${cls} class is due.\n\nPlease pay as soon as possible. Thank you.\n\nFrom ${MY_NAME}\n(${INSTITUTE_NAME})`;
            } else if (dueMonthsArray.length === 1) {
                return `Dear ${student.name},\n\nThis is a friendly reminder that your fee of ₹${feePerMonth} for ${dueMonthsArray[0]} for your ${cls} class is due.\n\nPlease pay as soon as possible. Thank you.\n\nFrom ${MY_NAME}\n(${INSTITUTE_NAME})`;
            } else {
                const monthName = formatMonthYear(month); 
                return `Dear ${student.name},\n\nThis is a friendly reminder that your fee of ₹${feePerMonth} for ${monthName} for your ${cls} class is due.\n\nPlease pay as soon as possible. Thank you.\n\nFrom ${MY_NAME}\n(${INSTITUTE_NAME})`;
            }
        }
        
function getPaidMsg(student, monthsStr, amount, txnId) { 
    const cls = student.class || 'Music'; 
    const monthArray = monthsStr.split(',');
    const displayMonths = monthArray.map(m => formatMonthYear(m)).join(", ");
    
    let msg = `Dear ${student.name},\n\nYour fee payment of ₹${amount} for the month(s) of ${displayMonths} for your ${cls} class has been successfully received by ${MY_NAME} (${INSTITUTE_NAME}).`; 
    if(txnId) { msg += `\nTransaction ID: ${txnId}`; } 
    msg += `\n\nThank you.`; 
    return msg; 
}
        
window.sendMsg = function(type, studentId, monthStr, amount = 0, isDue = true) { 
    const student = students.find(s => s.id === studentId); 
    if(!student) return; 
    
    let txnId = ""; 
    const firstMonth = monthStr.split(',')[0]; 
    if (!isDue && fees[firstMonth] && fees[firstMonth][studentId]) { 
        txnId = fees[firstMonth][studentId].transactionId || ""; 
    } 
    
    const msgBody = isDue ? getDueMsg(student, monthStr) : getPaidMsg(student, monthStr, amount, txnId); 
    
    if (type === 'mail') { 
        const subject = isDue ? "Fee Reminder" : "Payment Receipt"; 
        window.open(`mailto:${student.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msgBody)}`, '_self'); 
    } else {
        // 🟢 মাস্টার ফাংশন কল করা হলো
        window.choosePhoneAndSend(student, type, msgBody);
    }
}
        window.sendBirthdayWish = function(type, studentId) { 
    const student = students.find(s => s.id === studentId); 
    if(!student) return; 
    const msgBody = `Happy Birthday ${student.name}! Wishing you a fantastic day filled with music and joy. Best wishes from Srikanta Banerjee (Guitar, Bass Guitar, Piano, Keyboard, Violin, Mandolin Classes).`; 
    
    if (type === 'mail') { 
        window.open(`mailto:${student.email}?subject=${encodeURIComponent("Happy Birthday!")}&body=${encodeURIComponent(msgBody)}`, '_self'); 
    } else {
        // 🟢 মাস্টার ফাংশন কল করা হলো
        window.choosePhoneAndSend(student, type, msgBody);
    }
}
        
function dismissBirthday(studentId) {
    const currentYear = new Date().getFullYear();
    const uniqueKey = `${studentId}_${currentYear}`; 

    if (!dismissedBirthdays.includes(uniqueKey)) {
        dismissedBirthdays.push(uniqueKey);
        localStorage.setItem('dismissedBirthdays', JSON.stringify(dismissedBirthdays));
        
        renderDashboard();
        
        const Toast = Swal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2000,
            timerProgressBar: true
        });
        Toast.fire({
            icon: 'success',
            title: 'Birthday dismissed'
        });
    }
}

        let pendingAction = null, pinInput = "";
        function secureAction(callback, isInit = false) { pendingAction = callback; pinInput = ""; updatePinDots(); document.querySelector('.close-pin').style.display = isInit ? 'none' : 'block'; document.getElementById('securityOverlay').style.display = 'flex'; }
        function closePinScreen() { 
    if (!students || students.length === 0) {
        return; 
    }
    document.getElementById('securityOverlay').style.display = 'none'; 
    pendingAction = null; 
    pinInput = ""; 
}
        function pressPin(key) { if (key === 'C') pinInput = ""; else if (pinInput.length < 4) pinInput += key; updatePinDots(); }
        function updatePinDots() { document.querySelectorAll('.pin-dot').forEach((dot, index) => { index < pinInput.length ? dot.classList.add('filled') : dot.classList.remove('filled'); }); }
        
async function submitPin() {
    let currentPin = localStorage.getItem('app_pin');
    
    if (!currentPin) {
        currentPin = await dbGet('app_pin');
        if (currentPin) localStorage.setItem('app_pin', currentPin);
    }
    if (!currentPin) currentPin = '1234';

    if (pinInput === currentPin) {
        document.getElementById('securityOverlay').style.display = 'none';
        if (pendingAction) pendingAction();
        pendingAction = null;
        pinInput = "";
    } else {
        pinInput = ""; 
        updatePinDots(); 

        if (navigator.vibrate) navigator.vibrate(200);

        Swal.fire({
            icon: 'error',
            title: 'Incorrect PIN',
            text: 'Please try again!',
            toast: true,            
            position: 'top',        
            showConfirmButton: false,
            timer: 2000,            
            background: '#ffe4e6',  
            color: '#dc2626',       
            customClass: {
                popup: 'high-z-index-popup' 
            }
        });
    }
}
        
async function changeAppPin() { 
    const newPin = document.getElementById('newAppPin').value; 
    
    if (newPin.length === 4 && !isNaN(newPin)) { 
        await dbSet('app_pin', newPin); 
        
        localStorage.setItem('app_pin', newPin);
        
        Swal.fire('Success', 'PIN changed successfully.', 'success'); 
        document.getElementById('newAppPin').value = ''; 
    } else { 
        Swal.fire('Error', 'PIN must be 4 digits.', 'error'); 
    } 
}
        
        window.sendWelcomeMsg = function(type, studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    const msgBody = `Welcome ${student.name} to the ${student.class || 'Music'} class! We are glad to have you with us. Your classes are on ${student.class_day || 'scheduled day'} at ${student.class_time ? formatTime12H(student.class_time) : 'scheduled time'}. Regards, Srikanta Banerjee (Guitar, Bass Guitar, Piano, Keyboard, Violin & Mandolin Classes)`;
    
    if (type === 'mail') {
        window.open(`mailto:${student.email}?subject=${encodeURIComponent("Welcome to Music Classes")}&body=${encodeURIComponent(msgBody)}`, '_self');
    } else {
        // 🟢 মাস্টার ফাংশন কল করা হলো
        window.choosePhoneAndSend(student, type, msgBody);
    }
}
        
        window.shareWelcomePdf = async function(fileName) {
            const file = window.tempPdfFile;
            if (navigator.canShare && navigator.share && file) {
                try {
                    await navigator.share({
                        files: [file],
                        title: 'Welcome Note',
                        text: 'Welcome to Music Classes'
                    });
                } catch (err) {
                    console.log("Share failed", err);
                    alert("Share not supported or cancelled.");
                }
            } else {
                alert("Sharing not supported on this device/browser.");
            }
        };

        window.downloadWelcomePdf = function(fileName) {
             const pdf = window.tempPdfObj;
             if(pdf) pdf.save(fileName);
        };
        
        window.sendWelcomeSmsFromModal = function(studentId) {
            sendWelcomeMsg('sms', studentId);
        };

async function generateWelcomeNote(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    Swal.fire({
        title: 'Generating PDF...',
        text: 'Please wait...',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    document.getElementById('wnStudentName').textContent = student.name;
    document.getElementById('wnStudentNameSig').textContent = student.name;
    document.getElementById('wnClass').textContent = student.class || 'Music';

    // 🟢 Gender অ্যাড করা থাকলেই শো করবে (একই ফন্ট সাইজ ও স্টাইলে)
    const wnGenderRow = document.getElementById('wnGenderRow');
    const wnGenderEl = document.getElementById('wnGender');
    if (wnGenderRow && wnGenderEl) {
        if (student.gender && student.gender.trim() !== '') {
            wnGenderEl.textContent = student.gender;
            wnGenderRow.style.display = 'flex';
        } else {
            wnGenderEl.textContent = '';
            wnGenderRow.style.display = 'none';
        }
    }

// 🟢 Gender-এর ঠিক নিচে Note দেখানোর লজিক (Note থাকলেই শো হবে)
    let noteRowEl = document.getElementById('modalStudentNoteRow');
    if (!noteRowEl) {
        const gRow = document.getElementById('modalGenderRow');
        if (gRow) {
            noteRowEl = document.createElement('div');
            noteRowEl.id = 'modalStudentNoteRow';
            noteRowEl.style.cssText = 'display:none; justify-content:space-between; align-items:flex-start; padding: 8px 0; border-bottom: 1px dashed var(--border-color); font-size: 13px; gap: 10px;';
            noteRowEl.innerHTML = `<span style="font-weight:600; color:var(--text-muted); flex-shrink:0;"><i class="fas fa-sticky-note" style="color:var(--primary); margin-right:5px;"></i>Note:</span> <span id="modalStudentNote" style="font-weight:700; color:var(--text-main); text-align:right; word-break:break-word;"></span>`;
            gRow.insertAdjacentElement('afterend', noteRowEl);
        }
    }
    const noteSpanEl = document.getElementById('modalStudentNote');
    if (noteRowEl && noteSpanEl) {
        if (student.note && String(student.note).trim() !== '') {
            noteSpanEl.textContent = student.note;
            noteRowEl.style.display = 'flex';
        } else {
            noteSpanEl.textContent = '';
            noteRowEl.style.display = 'none';
        }
    }
    let timeStr = (student.class_day || '') + ' ' + (student.class_time ? formatTime12H(student.class_time) : '');
    document.getElementById('wnTime').textContent = timeStr.trim();
    document.getElementById('wnFee').textContent = '₹' + (student.fee_amount || DEFAULT_FEE) + '/-';
    document.getElementById('wnAddress').textContent = student.address || '';
    document.getElementById('wnPhone').textContent = student.phone || '';
    document.getElementById('wnFooterDate').textContent = new Date().toLocaleDateString('en-GB');

    const photoImg = document.getElementById('wnStudentPhoto');
    if (student.photo) {
        photoImg.src = student.photo;
        photoImg.style.display = 'block';
    } else {
        photoImg.style.display = 'none';
    }

    const studSigImg = document.getElementById('wnStudentSig');
    if (student.student_signature) {
        studSigImg.src = student.student_signature;
        studSigImg.style.display = 'block';
    } else {
        studSigImg.style.display = 'none';
    }

    const headerLogo = document.getElementById('wnHeaderLogo');
    const wmBox = document.getElementById('wnWatermarkBox');
    const wmImg = document.getElementById('wnWatermarkImg');
    if (instituteLogo) {
        headerLogo.src = instituteLogo;
        headerLogo.style.display = 'block';
        wmImg.src = instituteLogo;
        wmBox.style.display = 'flex';
    } else {
        headerLogo.style.display = 'none';
        wmBox.style.display = 'none';
    }

    const sigImg = document.getElementById('wnSigImg');
    if (authorizedSignature) {
        sigImg.src = authorizedSignature;
        sigImg.style.display = 'block';
    } else {
        sigImg.style.display = 'none';
    }

    setTimeout(async () => {
        const element = document.getElementById('welcomeNoteTemplate');
        element.style.display = 'block';

        try {
            if (document.fonts && document.fonts.ready) {
                await document.fonts.ready;
            }
        } catch (e) {}

        try {
            const captureWidth = 600;
            const captureHeight = Math.max(element.scrollHeight, element.offsetHeight);

            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff',
                width: captureWidth,
                height: captureHeight,
                windowWidth: 650,
                windowHeight: captureHeight + 40,
                x: 0,
                y: 0,
                scrollX: 0,
                scrollY: 0,
                onclone: (clonedDoc) => {
                    const clonedEl = clonedDoc.getElementById('welcomeNoteTemplate');
                    if (clonedEl) {
                        clonedDoc.body.style.margin = '0';
                        clonedDoc.body.style.padding = '0';
                        clonedDoc.body.innerHTML = '';
                        clonedEl.style.position = 'relative';
                        clonedEl.style.left = '0';
                        clonedEl.style.top = '0';
                        clonedEl.style.margin = '0';
                        clonedEl.style.display = 'block';
                        clonedEl.style.opacity = '1';
                        clonedEl.style.width = captureWidth + 'px';
                        clonedEl.style.height = 'auto';
                        clonedDoc.body.appendChild(clonedEl);
                    }
                }
            });

            element.style.display = 'none';

            const imgData = canvas.toDataURL('image/jpeg', 0.9);
            const { jsPDF } = window.jspdf;

            // 🟢 মোবাইল স্ক্রিন রেশিও অনুযায়ী ডায়নামিক PDF (পুরোটা দেখাবে, কিছু কাটবে না)
            const pdfWidth = 150;
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            const pdf = new jsPDF({
                orientation: 'p',
                unit: 'mm',
                format: [pdfWidth, pdfHeight]
            });

            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

            const fileName = `Welcome_${student.name.replace(/\s+/g, '_')}.pdf`;
            window.tempPdfObj = pdf;
            const pdfBlob = pdf.output('blob');
            window.tempPdfFile = new File([pdfBlob], fileName, { type: "application/pdf" });

            Swal.close();

            Swal.fire({
                title: 'Welcome Note Ready!',
                html: `
                    <div class="swal-custom-actions" style="display:flex; flex-direction:column; gap:10px;">
                        <button class="btn-whatsapp" onclick="shareWelcomePdf('${fileName}')" style="padding:10px; width:100%;">
                            <i class="fab fa-whatsapp"></i> Share PDF
                        </button>

                        <div style="display:flex; gap:5px;">
                            <button class="btn-whatsapp" style="background: #128C7E; flex:1;" onclick="sendWelcomeMsg('wa', ${studentId})">
                                <i class="fab fa-whatsapp"></i> Msg (WA)
                            </button>
                            <button class="btn-sms" style="flex:1;" onclick="sendWelcomeSmsFromModal(${studentId})">
                                <i class="fas fa-sms"></i> Send SMS
                            </button>
                        </div>

                        <button class="btn-primary" onclick="downloadWelcomePdf('${fileName}')" style="padding:10px; width:100%;">
                            <i class="fas fa-download"></i> Download PDF
                        </button>
                    </div>
                `,
                icon: 'success',
                showConfirmButton: true,
                confirmButtonText: 'Close',
                confirmButtonColor: '#d33',
                allowOutsideClick: false
            });

        } catch (err) {
            element.style.display = 'none';
            console.error(err);
            Swal.fire('Error', 'Failed to generate PDF.', 'error');
        }
    }, 250);
}

async function addStudent() { 
    const name = document.getElementById('studentName').value; 
    const className = document.getElementById('studentClass').value; 
    const day = document.getElementById('studentDay').value; 
    const time = document.getElementById('studentTime').value; 
    const fee = parseFloat(document.getElementById('studentFee').value) || DEFAULT_FEE; 
    const feeType = document.getElementById('studentFeeType').value; // 🟢 NEW: Fee Type
    const email = document.getElementById('studentEmail').value; 
    const guardian = document.getElementById('guardianName').value; 
    const phone = document.getElementById('phone').value; 
    const altPhone = document.getElementById('altPhone') ? document.getElementById('altPhone').value : ''; // 🟢 NEW 
    const address = document.getElementById('address').value; 
    const dob = document.getElementById('studentDOB').value; 
    const gender = document.getElementById('studentGender') ? document.getElementById('studentGender').value : '';
    const note = document.getElementById('studentNote') ? document.getElementById('studentNote').value.trim() : '';

    if (name.trim() === '') { 
        Swal.fire('Error', 'Name is required.', 'error'); 
        return; 
    } 

    let photoDisplay = '';
    if (currentPhotoBase64) {
        photoDisplay = `<img src="${currentPhotoBase64}" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 2px solid #000; margin-bottom: 10px;">`;
    } else {
        photoDisplay = `<div style="width: 80px; height: 80px; border-radius: 50%; background: #eee; display: flex; align-items: center; justify-content: center; margin: 0 auto 10px auto; border: 1px solid #ccc;">No Photo</div>`;
    }

    let timeDisplay = time;
    if(time) {
        const [h, m] = time.split(':');
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 || 12;
        timeDisplay = `${h12}:${m} ${ampm}`;
    }
    
    let sigDisplay = currentStudentSignature 
        ? `<div style="margin-top:5px;"><img src="${currentStudentSignature}" style="max-height: 40px; border:1px solid #ddd; padding:2px;"></div>` 
        : '<span style="color:red;">No</span>';

    const dobDisplay = dob ? new Date(dob).toLocaleDateString('en-IN') : '-';
    const feeTypeDisplay = feeType === 'per_class' ? 'Per Class' : 'Monthly'; // 🟢 NEW: পপআপের জন্য

    const detailsHtml = `
        <div style="text-align: center;">${photoDisplay}</div>
        <div style="text-align: left; font-size: 14px; line-height: 1.6; background: var(--bg-input); padding: 15px; border-radius: 8px;">
            <div><strong>Name:</strong> ${name}</div>
            ${gender ? `<div><strong>Gender:</strong> ${gender}</div>` : ''}
            <div><strong>Class:</strong> ${className || '-'}</div>
            <div><strong>Time:</strong> ${day || ''} ${timeDisplay || ''}</div>
            <div><strong>Fee:</strong> ₹${fee} <span style="color:var(--primary); font-size:12px; font-weight:bold;">(${feeTypeDisplay})</span></div>
            <div><strong>Phone:</strong> ${phone || '-'}</div>
            <div><strong>Guardian:</strong> ${guardian || '-'}</div>
            <div><strong>Address:</strong> ${address || '-'}</div>
            ${note ? `<div><strong>Note:</strong> ${note}</div>` : ''}
            <div><strong>Email:</strong> ${email || '-'}</div>
            <div><strong>DOB:</strong> ${dobDisplay}</div>
            <div><strong>Signature:</strong> ${sigDisplay}</div>
        </div>
        <div style="margin-top: 10px; font-size: 12px; color: var(--danger);">
            * Please check carefully before saving.
        </div>
    `;

    const result = await Swal.fire({
        title: 'Check Details',
        html: detailsHtml,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Confirm & Save',
        cancelButtonText: 'Edit / Cancel',
        confirmButtonColor: 'var(--success)',
        cancelButtonColor: 'var(--danger)',
        allowOutsideClick: false 
    });

    if (result.isConfirmed) {
        
        const newStudent = { 
            id: Date.now(), 
            serial_no: studentSerialCounter++, 
            name, 
            class: className, 
            class_day: day, 
            class_time: time, 
            fee_amount: fee, 
            fee_type: feeType, // 🟢 NEW: ডাটাবেসে সেভ হচ্ছে
            email, 
            guardian, 
            phone, 
            altPhone: altPhone, // 🟢 NEW
            address, 
            dob: dob, 
            gender: gender,
            note: note,
            photo: currentPhotoBase64, 
            student_signature: currentStudentSignature, 
            joining_date: new Date().toISOString().split('T')[0], 
            status: { isActive: true, history: [{ status: 'Active', date: new Date().toISOString().split('T')[0], note: 'Joined' }] } 
        }; 

        students.push(newStudent); 
        
        document.getElementById('studentName').value = ''; 
        document.getElementById('studentClass').value = ''; 
        document.getElementById('studentFee').value = ''; 
        document.getElementById('studentEmail').value = ''; 
        document.getElementById('guardianName').value = ''; 
        document.getElementById('phone').value = ''; 
        if (document.getElementById('altPhone')) document.getElementById('altPhone').value = ''; // 🟢 NEW 
        document.getElementById('address').value = ''; 
        document.getElementById('studentDOB').value = '';
        if (document.getElementById('studentGender')) document.getElementById('studentGender').value = '';
        if (document.getElementById('studentNote')) document.getElementById('studentNote').value = '';
        document.getElementById('studentDay').value = ''; 
        document.getElementById('studentTime').value = ''; 
        document.getElementById('photoPreview').style.display = 'none'; 
        document.getElementById('photoPlaceholder').style.display = 'block'; 
        currentPhotoBase64 = null; 
        currentStudentSignature = null;
        document.getElementById('signatureStatus').style.display = 'none';
        document.getElementById('addStudentCamera').value = ''; 
        document.getElementById('addStudentGallery').value = ''; 
        
        loadAllData(); 
        
        Swal.fire({
            title: 'Student Added!',
            html: `
                <p>Send Welcome Message via:</p>
                <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:center; margin-top:15px;">
                    <button class="btn-whatsapp btn-like" onclick="sendWelcomeMsg('wa', ${newStudent.id})"><i class="fab fa-whatsapp"></i> WhatsApp</button>
                    <button class="btn-sms btn-like" onclick="sendWelcomeMsg('sms', ${newStudent.id})"><i class="fas fa-sms"></i> SMS</button>
                </div>
                <div style="margin-top:15px;">
                    <button class="btn-welcome btn-like" onclick="generateWelcomeNote(${newStudent.id})" style="width:100%;"><i class="fas fa-file-pdf"></i> Generate Bangla Welcome Note</button>
                </div>
            `,
            icon: 'success',
            showConfirmButton: true,
            confirmButtonColor: '#d33', 
            confirmButtonText: 'Done / Close',
            showCloseButton: true,
            allowOutsideClick: false 
        });

        db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(newStudent.id)).set(newStudent).catch(e => console.log(e));
        dbSet('studentSerialCounter', studentSerialCounter).catch(e => console.log(e));
    } 
}

// 🟢 NEW: Attendance Monthly Sub-collection Sync (Fix for 1MB Limit)
window.syncAttendanceToFirebase = async function() {
    const user = firebase.auth().currentUser;
    const targetUid = new URLSearchParams(window.location.search).get('manager') || (user ? user.uid : DOC_ID);
    if (!targetUid) return;

    let monthlyAtt = {};
    Object.keys(attendance).forEach(date => {
        // Date থেকে YYYY-MM (বছর ও মাস) বের করা
        let monthStr = "";
        if (date.includes('-')) {
            monthStr = date.substring(0, 7); // YYYY-MM
        } else if (date.includes('/')) {
            const parts = date.split('/');
            monthStr = `${parts[2]}-${parts[1]}`;
        }
        
        if (monthStr) {
            if(!monthlyAtt[monthStr]) monthlyAtt[monthStr] = {};
            monthlyAtt[monthStr][date] = attendance[date];
        }
    });
    
    let promises = [];
    for (const m of Object.keys(monthlyAtt)) {
        promises.push(db.collection(COLLECTION_NAME).doc(targetUid).collection('attendance').doc(m).set({ records: monthlyAtt[m] }, { merge: true }));
    }
    await Promise.all(promises);
};

// 🟢 NEW: Fees Monthly Sub-collection Sync
window.syncFeesToFirebase = async function() {
    const user = firebase.auth().currentUser;
    const targetUid = new URLSearchParams(window.location.search).get('manager') || (user ? user.uid : DOC_ID);
    if (!targetUid) return;

    let promises = [];
    for (const monthStr of Object.keys(fees)) {
        let monthlyFee = {};
        monthlyFee[monthStr] = fees[monthStr];
        promises.push(db.collection(COLLECTION_NAME).doc(targetUid).collection('fees').doc(monthStr).set({ records: monthlyFee }, { merge: true }));
    }
    await Promise.all(promises);
};

async function saveData() { 
    await window.syncAttendanceToFirebase(); 
    await window.syncFeesToFirebase(); 
    await dbSet('reminders', reminders);
    await dbSet('globalMaterials', globalMaterials); 
    await dbSet('studentSerialCounter', studentSerialCounter); 
}

function loadAllData() { 
    renderDashboard(); 
    loadStudentsList(); 
    renderAttendance(); 
    renderFees(); 
    renderReminders(); 
    
    // 🟢 অ্যাপ লোড হওয়ার সাথে সাথেই Tomorrow's Classes লোড হবে
    if (typeof window.renderDayWiseClasses === 'function') {
        window.renderDayWiseClasses('tomorrow');
    }
}
        
async function exportData() { 
    const currentPin = localStorage.getItem('app_pin') || await dbGet('app_pin') || '1234';

    const data = { 
        students: students || [], 
        attendance: attendance || {}, 
        fees: fees || {}, 
        reminders: reminders || [], 
        globalMaterials: globalMaterials || [], 
        salesDataArray: salesDataArray || [], // 🟢 Sales Data যুক্ত করা হলো
        stockInventory: window.stockInventory || [], // 🟢 Stock Data যুক্ত করা হলো
        studentSerialCounter: studentSerialCounter || 1,
        instituteLogo: instituteLogo || null, 
        authorizedSignature: authorizedSignature || null,
        app_pin: currentPin 
    }; 
    
    const jsonStr = JSON.stringify(data); 
    const defaultDate = new Date().toISOString().split('T')[0]; 
    const defaultName = `MusicClass_FullBackup_${defaultDate}.json`; 
    
    try { 
        if (window.showSaveFilePicker) { 
            const handle = await window.showSaveFilePicker({ 
                suggestedName: defaultName, 
                types: [{ description: 'JSON Backup File', accept: { 'application/json': ['.json'] }, }], 
            }); 
            const writable = await handle.createWritable(); 
            await writable.write(jsonStr); 
            await writable.close(); 
        } else { 
            const blob = new Blob([jsonStr], { type: "application/json" }); 
            const url = URL.createObjectURL(blob); 
            const a = document.createElement('a'); 
            a.href = url; 
            a.download = defaultName; 
            document.body.appendChild(a); 
            a.click(); 
            document.body.removeChild(a); 
            URL.revokeObjectURL(url); 
        } 
        
        dbSet('lastBackupDate', new Date().toISOString()).catch(e => console.log('Offline backup done'));

        Swal.fire({ 
            title: 'Full Backup Successful!', 
            text: 'All data (Students, Fees, Sales, Stock, Signature & PIN) saved offline.', 
            icon: 'success' 
        }); 
    } catch (err) { 
        if (err.name !== 'AbortError') { 
            console.error(err); 
            Swal.fire('Error', 'Failed to save backup.', 'error'); 
        } 
    } 
}

async function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = ''; 

    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const json = e.target.result;
            const importedData = JSON.parse(json);

            if (!importedData || !importedData.students) {
                Swal.fire('Error', 'Invalid backup file.', 'error');
                return;
            }

            const totalStudents = importedData.students.length;
            let loadedCount = 0;

            Swal.fire({
                title: 'Restoring Data...',
                html: `
                    <div style="margin-bottom: 15px;">
                        <i class="fas fa-cloud-upload-alt fa-3x" style="color: var(--primary);"></i>
                    </div>
                    <h1 style="color: var(--success); font-weight: bold; font-size: 40px; margin: 0;" id="live-counter">0</h1>
                    <p style="margin: 5px 0 15px 0; color: var(--text-muted); font-size: 14px;">
                        STUDENTS RESTORED OUT OF <b>${totalStudents}</b>
                    </p>
                    <div style="width: 100%; background-color: #e2e8f0; border-radius: 10px; overflow: hidden; height: 10px; margin-bottom: 10px;">
                        <div id="live-progress-bar" style="width: 0%; height: 100%; background-color: var(--primary); transition: width 0.1s;"></div>
                    </div>
                    <div id="restore-status" style="font-size: 12px; color: var(--danger); font-weight: 500;">
                        Initializing...
                    </div>
                `,
                showConfirmButton: false,
                allowOutsideClick: false,
                didOpen: () => {
                    Swal.showLoading();
                }
            });

            students = importedData.students.map(migrateStudentData);
            attendance = importedData.attendance || {};
            fees = importedData.fees || {};
            reminders = importedData.reminders || [];
            globalMaterials = importedData.globalMaterials || []; 
            salesDataArray = importedData.salesDataArray || []; // 🟢 Sales রিস্টোর
            window.stockInventory = importedData.stockInventory || []; // 🟢 Stock রিস্টোর
            studentSerialCounter = importedData.studentSerialCounter || 1;
            
            if(importedData.instituteLogo) instituteLogo = importedData.instituteLogo;
            if(importedData.authorizedSignature) authorizedSignature = importedData.authorizedSignature;
            if(importedData.app_pin) localStorage.setItem('app_pin', importedData.app_pin);

            const user = firebase.auth().currentUser;
            if (user) {
                document.getElementById('restore-status').innerText = "Syncing Fees & Attendance...";
                
                // 🟢 পুরনো ব্যাকআপ ডেটা নিজে থেকেই Yearly Sub-collection এ সেভ হয়ে যাবে!
                await window.syncAttendanceToFirebase();
                await window.syncFeesToFirebase();
                
                // মেইন ডকুমেন্টে যদি কিছু থেকে থাকে, তা মুছে দেবে
                db.collection(COLLECTION_NAME).doc(user.uid).update({
                    attendance: firebase.firestore.FieldValue.delete(),
                    fees: firebase.firestore.FieldValue.delete()
                }).catch(e => console.log(e));
                dbSet('reminders', reminders).catch(console.error);
                dbSet('globalMaterials', globalMaterials).catch(console.error); 
                dbSet('stockData', window.stockInventory).catch(console.error); // 🟢 Stock ফায়ারবেসে সেভ
                
                const currentYear = document.getElementById('salesYearFilter')?.value || new Date().getFullYear();
                window.syncSalesToFirebase(currentYear); // 🟢 Sales ফায়ারবেসে সেভ
                
                dbSet('studentSerialCounter', studentSerialCounter).catch(console.error);
                if(instituteLogo) dbSet('instituteLogo', instituteLogo).catch(console.error);
                if(authorizedSignature) dbSet('authorizedSignature', authorizedSignature).catch(console.error);
                if(importedData.app_pin) dbSet('app_pin', importedData.app_pin).catch(console.error);

                const snapshot = await db.collection(COLLECTION_NAME).doc(user.uid).collection('students').get();
                const deleteBatch = db.batch();
                snapshot.docs.forEach(doc => { deleteBatch.delete(doc.ref); });
                await deleteBatch.commit();

                document.getElementById('restore-status').innerText = "Uploading students...";
                
                let writeBatch = db.batch();
                let batchCount = 0;

                for (const s of students) {
                    const ref = db.collection(COLLECTION_NAME).doc(user.uid).collection('students').doc(String(s.id));
                    writeBatch.set(ref, s);
                    
                    batchCount++;
                    loadedCount++;

                    const counterEl = document.getElementById('live-counter');
                    const progressEl = document.getElementById('live-progress-bar');
                    
                    if(counterEl) counterEl.innerText = loadedCount;
                    if(progressEl) {
                        const percentage = (loadedCount / totalStudents) * 100;
                        progressEl.style.width = percentage + "%";
                    }

                    if (batchCount >= 400) {
                        await writeBatch.commit();
                        writeBatch = db.batch();
                        batchCount = 0;
                    }
                }
                if (batchCount > 0) await writeBatch.commit();
            }

            loadAllData();
            window.renderSalesUI(); // 🟢 Sales UI আপডেট
            window.renderStockTable(); // 🟢 Stock UI আপডেট
            window.renderInventoryDropdown(); // 🟢 Dropdown আপডেট
            
            if(authorizedSignature) {
                const sigPreview = document.getElementById('authSigPreview');
                if(sigPreview) {
                    sigPreview.src = authorizedSignature;
                    sigPreview.style.display = 'block';
                    document.getElementById('removeAuthSigBtn').style.display = 'inline-block';
                }
            }

            Swal.fire({
                title: 'Restore Complete!',
                html: `Successfully restored <b>${loadedCount}</b> students.<br>All Fees, Sales, and Stocks are recovered.`,
                icon: 'success',
                confirmButtonColor: 'var(--primary)'
            });

        } catch (error) {
            console.error("Restore Error:", error);
            Swal.fire('Error', 'Failed to restore. Check console.', 'error');
        }
    };
    reader.readAsText(file);
}

function openTab(tabName) { 
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active')); 
    document.querySelectorAll('.nav-item').forEach(button => button.classList.remove('active')); 
    document.getElementById(tabName).classList.add('active'); 
    const navBtns = document.querySelectorAll('.nav-item'); 
    navBtns.forEach(btn => { if(btn.getAttribute('onclick').includes(tabName)) btn.classList.add('active'); }); 
    if(tabName === 'dashboard') renderDashboard(); 
    if(tabName === 'analytics') updateYearlyChart(); 
    if(tabName === 'studentMgmt') {
        loadStudentsList();
        currentStudentSignature = null;
        document.getElementById('signatureStatus').style.display = 'none';
    }
if(tabName === 'sales') {
        const saleDateInput = document.getElementById('saleDate');
        if (saleDateInput && !saleDateInput.value) {
            saleDateInput.value = window.getTodaySaleDateStr();
        }
        window.renderSalesUI(); // 🟢 এখানে UI কথাটি যুক্ত করতে হবে
    }
    if(tabName === 'attendance') {
        const now = new Date();
        const hours = now.getHours().toString().padStart(2, '0');
        const mins = now.getMinutes().toString().padStart(2, '0');
        document.getElementById('attendanceTime').value = `${hours}:${mins}`;
        renderAttendance();
    }
    if(tabName === 'fees') renderFees();
    if(tabName === 'reminders') {
        renderReminders();
        renderGlobalMaterials();
    }
}

function migrateStudentData(student) { 
    if (!student.status) { student.status = { isActive: true, history: [] }; }
    if (student.status && !student.status.history) { const oldNote = student.status.note || 'Legacy data'; const oldDate = student.status.isActive ? (student.status.last_active_date || student.joining_date) : (student.status.last_inactive_date || student.joining_date); student.status.history = [{ status: student.status.isActive ? 'Active' : 'Inactive', date: oldDate, note: oldNote }]; } 
    if (student.fee_amount === undefined) student.fee_amount = DEFAULT_FEE; 
    if (!student.photo) student.photo = null; 
    if (!student.dob) student.dob = null; 
    if (!student.student_signature) student.student_signature = null; 
    return student; 
}

let currentPhotoBase64 = null; let currentEditPhotoBase64 = null; let photoSelectionContext = 'add';
function openPhotoSourceModal(context) { photoSelectionContext = context; document.getElementById('photoSourceModal').style.display = 'flex'; }
function triggerCamera() { closeModal('photoSourceModal'); const id = photoSelectionContext === 'add' ? 'addStudentCamera' : 'editStudentCamera'; document.getElementById(id).click(); }
function triggerGallery() { closeModal('photoSourceModal'); const id = photoSelectionContext === 'add' ? 'addStudentGallery' : 'editStudentGallery'; document.getElementById(id).click(); }

function handlePhotoSelection(input, context) {
    const file = input.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                
                const maxWidth = 120; 
                const scaleSize = maxWidth / img.width;
                canvas.width = maxWidth;
                canvas.height = img.height * scaleSize;
                
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                
                const base64 = canvas.toDataURL('image/jpeg', 0.4); 

                if (context === 'add') {
                    currentPhotoBase64 = base64;
                    document.getElementById('photoPreview').src = base64;
                    document.getElementById('photoPreview').style.display = 'block';
                    document.getElementById('photoPlaceholder').style.display = 'none';
                } else {
                    currentEditPhotoBase64 = base64;
                    document.getElementById('editPhotoPreview').src = base64;
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}

function sanitizeData(obj) {
    if (obj === undefined) return null;
    return JSON.parse(JSON.stringify(obj, (k, v) => v === undefined ? null : v));
}

async function dbSet(key, value) {
    try {
        const user = firebase.auth().currentUser;
        if (!user) throw new Error("User not logged in.");
        
        const docRef = db.collection(COLLECTION_NAME).doc(user.uid);
        const cleanValue = sanitizeData(value);
        
        await docRef.set({ [key]: cleanValue }, { merge: true });
        console.log(`✅ Saved: ${key}`);
    } catch (error) {
        console.error(`❌ Save Error (${key}):`, error);
        throw new Error(`Failed to save ${key}`);
    }
}

function openStatusChangeModal(id, toActive) { document.getElementById('statusChangeStudentId').value = id; document.getElementById('statusChangeToActive').value = toActive; document.getElementById('statusChangeTitle').textContent = toActive ? 'Activate Student' : 'Deactivate Student'; document.getElementById('statusDate').valueAsDate = new Date(); document.getElementById('statusNote').value = ''; document.getElementById('statusChangeModal').style.display = 'flex'; }

async function saveStatusChange() { 
    const id = parseInt(document.getElementById('statusChangeStudentId').value); 
    const toActive = document.getElementById('statusChangeToActive').value === 'true'; 
    const note = document.getElementById('statusNote').value.trim(); 
    const statusDate = document.getElementById('statusDate').value; 
    
    if (!statusDate) { Swal.fire('Error', 'Please select a date.', 'error'); return; } 
    
    const student = students.find(s => s.id === id); 
    if (student) { 
        student.status.isActive = toActive; 
        student.status.history.unshift({ status: toActive ? 'Active' : 'Inactive', date: statusDate, note: note || (toActive ? 'Re-activated' : 'Deactivated') }); 
        
        // 🟢 MAGIC FIX 1: await সরিয়ে দেওয়া হলো, ডেটা ব্যাকগ্রাউন্ডে সেভ হবে
        db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(id)).update({
            status: student.status
        }).catch(e => console.log("Offline sync pending"));

        // 🟢 MAGIC FIX 2: await সরিয়ে দেওয়া হলো
        saveData().catch(e => console.log("Background sync pending")); 
        
        loadAllData(); 
        closeModal('statusChangeModal'); 
        
        // 🟢 MAGIC FIX 3: Status Change Success Popup with WA/SMS Buttons (Instant Show)
        const statusText = toActive ? 'Activated' : 'Deactivated';
        const actionNote = note || (toActive ? 'Re-activated' : 'Deactivated');
        
        Swal.fire({
            title: `Student ${statusText}!`,
            html: `
                <p style="font-size:14px; margin-bottom:15px;">The profile of <b>${student.name}</b> is now ${statusText}.</p>
                <p style="font-size:13px; color:var(--text-muted); margin-bottom:15px;">Notify student via:</p>
                <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                    <button class="btn-whatsapp btn-like" onclick="window.sendStatusMsg('wa', ${student.id}, ${toActive}, '${actionNote.replace(/'/g, "\\'")}')" style="padding:10px 20px;"><i class="fab fa-whatsapp"></i> WhatsApp</button>
                    <button class="btn-sms btn-like" onclick="window.sendStatusMsg('sms', ${student.id}, ${toActive}, '${actionNote.replace(/'/g, "\\'")}')" style="padding:10px 20px;"><i class="fas fa-sms"></i> SMS</button>
                </div>
            `,
            icon: 'success',
            showConfirmButton: true,
            confirmButtonText: 'Done / Close',
            confirmButtonColor: '#d33',
            allowOutsideClick: false
        });
    } 
}

// 🟢 NEW: Function to send message when student status changes
window.sendStatusMsg = function(type, studentId, isActive, note) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    // 🟢 ডায়নামিক ইন্সটিটিউট এবং সাবজেক্টের নাম
    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const subject = student.class || 'Music';
    let msgBody = '';

    // 🟢 মেসেজের ডিজাইন (Active ও Inactive এর জন্য আলাদা)
    if (isActive) {
        msgBody = `Dear ${student.name},\n\nYour profile for ${subject} classes has been successfully ACTIVATED. 🎉\n\nNote: ${note}\n\nYou can now log in to your Student Portal to check updates, study materials, and track your practice.\n\nWelcome back!\n\nRegards,\nSrikanta Banerjee\n(${instName})`;
    } else {
        msgBody = `Dear ${student.name},\n\nYour profile for ${subject} classes has been temporarily DEACTIVATED.\n\nReason: ${note}\n\nPlease contact us if you have any questions or wish to resume your classes.\n\nRegards,\nSrikanta Banerjee\n(${instName})`;
    }

    if (type === 'wa') {
        let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
        if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
        
        if (cleanPhone) {
            window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msgBody)}`, '_blank');
        } else {
            Swal.fire('Error', 'No valid phone number found!', 'error');
        }
    } else if (type === 'sms') {
        if (student.phone) {
            window.open(`sms:${student.phone}?body=${encodeURIComponent(msgBody)}`, '_self');
        } else {
            Swal.fire('Error', 'No valid phone number found!', 'error');
        }
    }
};
function formatTime12H(timeStr) {
    if(!timeStr) return '';
    const [h, m] = timeStr.split(':');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${ampm}`;
}

function getStudentHtml(student) { 
    const photoSrc = student.photo ? student.photo : 'https://via.placeholder.com/40?text=S'; 
    const phoneText = student.phone ? `<span class="student-phone-sub">${student.phone}</span>` : ''; 
    const formattedTime = student.class_time ? formatTime12H(student.class_time) : '';
    const dayText = student.class_day ? `<span class="student-time-sub">${student.class_day} ${formattedTime}</span>` : ''; 
    const hiddenAddress = `<span style="display:none;">${student.address || ''}</span>`;
    return `
    <div class="student-cell" data-gender="${(student.gender || '').trim().toLowerCase()}">
        <img src="${photoSrc}" class="student-thumb" loading="lazy">
        <div class="student-info">
            <span class="student-name-link" onclick="showStudentDetails(${student.id})">${student.name}</span>
            ${phoneText}
            ${dayText}
            ${hiddenAddress}
        </div>
    </div>`; 
}

function isMonthDue(monthStr) { const now = new Date(); now.setHours(0,0,0,0); const [year, month] = monthStr.split('-').map(Number); const firstDayOfMonth = new Date(year, month - 1, 1); if (firstDayOfMonth > now) return false; const currentYear = now.getFullYear(), currentMonthIndex = now.getMonth(), currentDay = now.getDate(); if (year < currentYear) return true; if (year === currentYear && month - 1 < currentMonthIndex) return true; return year === currentYear && month - 1 === currentMonthIndex && currentDay > DUE_DATE; }

function formatMonthYear(monthStr) { const [year, month] = monthStr.split('-'); const date = new Date(year, month - 1); return date.toLocaleString('en-US', { month: 'long', year: 'numeric' }); }

window.getContactButtons = function(studentId, month) { 
    const student = students.find(s => s.id === studentId); 
    if (!student || !student.phone) return 'N/A'; 
    let phoneStr = student.phone.replace(/[^0-9]/g, '');
    return `
        <div style="display:flex; gap:6px; align-items:center;">
            <button onclick="window.callStudent(${student.id})" title="Call" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#059669; color:#fff; border-radius:6px; border:none; cursor:pointer;"><i class="fas fa-phone-alt"></i></button>
            <button onclick="sendMsg('wa', ${student.id}, '${month}')" title="WhatsApp" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#25D366; color:#fff; border-radius:6px; border:none; cursor:pointer;"><i class="fab fa-whatsapp" style="font-size:16px;"></i></button>
            <button onclick="sendMsg('sms', ${student.id}, '${month}')" title="SMS" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#f59e0b; color:#fff; border-radius:6px; border:none; cursor:pointer;"><i class="fas fa-sms"></i></button>
        </div>
    `;
};
window.getAllContactButtons = function(student) { 
    if (!student || !student.phone) return 'N/A'; 
    let phoneStr = student.phone.replace(/[^0-9]/g, '');
    return `
        <div style="display:flex; gap:6px; align-items:center;">
            <button onclick="window.callStudent(${student.id})" title="Call" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#059669; color:#fff; border-radius:6px; border:none; cursor:pointer;"><i class="fas fa-phone-alt"></i></button>
            <button onclick="sendGeneralMsg('wa', ${student.id})" title="WhatsApp" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#25D366; color:#fff; border-radius:6px; border:none; cursor:pointer;"><i class="fab fa-whatsapp" style="font-size:16px;"></i></button>
            <button onclick="sendGeneralMsg('sms', ${student.id})" title="SMS" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#f59e0b; color:#fff; border-radius:6px; border:none; cursor:pointer;"><i class="fas fa-sms"></i></button>
        </div>
    `;
};
function showFeeBreakdown(type, specificMonth = null, activeOnly = false) {
    const selectedMonth = specificMonth || document.getElementById('feeMonth').value;
    if(!selectedMonth) return;
    const monthIsDue = isMonthDue(selectedMonth);
    
    const list = students.filter(s => {
        if(!wasStudentActiveDuringMonth(s, selectedMonth)) return false;
        const feeRecord = fees[selectedMonth]?.[s.id];
        const isPaid = feeRecord?.status === 'paid';
        if (type === 'collected') return isPaid;
        
        // 🟢 FIX: Main Dashboard এর সাথে Due লিস্টের লজিক একদম সেম করা হলো
        if (type === 'due') {
            if (activeOnly && !window.isStudentCurrentlyActive(s)) return false;
            const presentDays = window.getPresentCountForMonth(s.id, selectedMonth);
            const hasAttended = presentDays > 0;
            const feeType = s.fee_type || 'monthly';
            
            let isDueNow = false;
            if (feeType === 'per_class') {
                isDueNow = presentDays > 0;
            } else {
                isDueNow = hasAttended || monthIsDue;
            }
            return !isPaid && isDueNow;
        }
        return false;
    });

    if (type === 'collected') {
        list.sort((a, b) => {
            const dateA = new Date(fees[selectedMonth][a.id].date);
            const dateB = new Date(fees[selectedMonth][b.id].date);
            return dateB - dateA; 
        });
    } else if (type === 'due') {
        list.sort((a, b) => {
            const duesA = getDueMonthsList(a.id).length;
            const duesB = getDueMonthsList(b.id).length;
            return duesB - duesA;
        });
    }
    
    document.getElementById('classStudentsTitle').textContent = type === 'collected' ? `Paid Students (${formatMonthYear(selectedMonth)})` : `Due Students (${formatMonthYear(selectedMonth)})`;
    const tableBody = document.querySelector('#classStudentsTable tbody');
    const tableHead = document.querySelector('#classStudentsTable thead tr');
    
    tableHead.innerHTML = '<th>ID</th><th>Student</th><th>Contact</th>';
    tableBody.innerHTML = '';
    
    if(list.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">No students found.</td></tr>';
    } else {
        list.forEach(s => {
            const feeRecord = fees[selectedMonth]?.[s.id];
            let info = '';
            if(type === 'collected') {
                info = `<br><span style="font-size:10px; color:green;">₹${feeRecord.amount} on ${new Date(feeRecord.date).toLocaleDateString()}</span>`;
            } else {
                // 🟢 FIX: Accurate Due Amount Calculation
                const totalDueMonths = getDueMonthsList(s.id).length;
                const dueAmt = window.getCalculatedDueAmount(s, selectedMonth);
                info = `<br><span style="font-size:10px; color:red;">Due: ₹${dueAmt} (${totalDueMonths} Months Pending)</span>`;
            }
            
            tableBody.innerHTML += `<tr><td>${s.serial_no}</td><td>${getStudentHtml(s)}${info}</td><td>${type === 'due' ? getContactButtons(s.id, selectedMonth) : getAllContactButtons(s)}</td></tr>`;
        });
    }
    document.getElementById('classStudentsModal').style.display = 'flex';
}

function showClassStudents(className) { 
    document.getElementById('classStudentsTitle').textContent = `Students in ${className} Class`; 
    const tableBody = document.querySelector('#classStudentsTable tbody'); 
    const tableHead = document.querySelector('#classStudentsTable thead tr');
    tableHead.innerHTML = '<th>ID</th><th>Student</th><th>Contact</th>'; 
    tableBody.innerHTML = ''; 
    
    // স্পেস থাকলেও সব স্টুডেন্টকে খুঁজে পাওয়ার লজিক
    const classStudents = students.filter(s => isStudentCurrentlyActive(s) && (s.class ? s.class.trim().replace(/\s+/g, ' ') : 'Unassigned') === className); 
    
    // 🟢 ম্যাজিক ফিক্স: getContactButtons এর বদলে getAllContactButtons দেওয়া হলো
    classStudents.forEach(s => { 
        tableBody.innerHTML += `<tr>
            <td>${s.serial_no}</td>
            <td>${getStudentHtml(s)}</td>
            <td>${getAllContactButtons(s)}</td>
        </tr>`; 
    }); 
    
    document.getElementById('classStudentsModal').style.display = 'flex'; 
}

function showCategoryList(type) { 
    const list = students.filter(s => type === 'active' ? isStudentCurrentlyActive(s) : !isStudentCurrentlyActive(s)); 
    document.getElementById('classStudentsTitle').textContent = type === 'active' ? 'Active Students' : 'Inactive Students'; 
    const tableBody = document.querySelector('#classStudentsTable tbody'); 
    const tableHead = document.querySelector('#classStudentsTable thead tr');
    tableHead.innerHTML = '<th>ID</th><th>Student</th><th>Contact</th>'; 
    tableBody.innerHTML = ''; 
    if(list.length === 0) { tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">No students found.</td></tr>'; } 
    else { list.forEach(s => { tableBody.innerHTML += `<tr><td>${s.serial_no}</td><td>${getStudentHtml(s)}</td><td>${getAllContactButtons(s)}</td></tr>`; }); } 
    document.getElementById('classStudentsModal').style.display = 'flex'; 
}

function checkBirthday(dobString) { if (!dobString) return false; const today = new Date(); const dob = new Date(dobString); return today.getDate() === dob.getDate() && today.getMonth() === dob.getMonth(); }

// =====================================================================
// 🟢 ADVANCED WEEKLY REMINDER SYSTEM (FIXED SEARCH, OPTIONAL DATE/TIME & ICON BUTTONS)
// =====================================================================

window.generateReminderStudentListHtml = function(studentsList) {
    let html = '';
    studentsList.forEach(s => {
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        html += `
            <div class="rem-student-item" onclick="window.selectReminderStudent('${s.id}', this)" style="display:flex; align-items:center; padding: 10px; border-bottom: 1px solid var(--border-color); cursor:pointer; transition: 0.2s; background: var(--bg-card);">
                <img src="${photoSrc}" style="width: 35px; height: 35px; border-radius: 50%; object-fit: cover; margin-right: 12px; border: 1px solid #cbd5e1; flex-shrink: 0;">
                <div style="flex-grow: 1; text-align: left; line-height:1.2;">
                    <div class="rem-student-name" style="font-weight: 600; font-size: 14px; color: var(--text-main);">${s.name}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">${s.class || 'N/A'} | ${s.class_day || ''} ${s.class_time || ''}</div>
                </div>
            </div>
        `;
    });
    return html;
};

window.filterReminderStudentList = function() {
    const filter = document.getElementById('swal-search-rem-student').value.toUpperCase();
    const items = document.querySelectorAll('.rem-student-item');
    items.forEach((item, index) => {
        if (index === 0 && filter.length > 0) { item.style.display = "none"; return; } 
        if (index === 0) { item.style.display = "flex"; return; }
        
        const nameEl = item.querySelector('.rem-student-name');
        const text = nameEl ? nameEl.textContent || nameEl.innerText : item.innerText;
        item.style.display = text.toUpperCase().indexOf(filter) > -1 ? "flex" : "none";
    });
};

window.selectReminderStudent = function(targetId, divElement) {
    document.getElementById('selected-rem-student-id').value = targetId;
    document.querySelectorAll('.rem-student-item').forEach(item => {
        item.style.backgroundColor = 'var(--bg-card)';
        item.style.borderLeft = '4px solid transparent';
    });
    divElement.style.backgroundColor = 'rgba(99, 102, 241, 0.1)';
    divElement.style.borderLeft = '4px solid var(--primary)';
};

window.addReminder = async function() { 
    let activeSt = students.filter(s => window.isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));
    let listHtml = window.generateReminderStudentListHtml(activeSt);

    const { value: formValues, isConfirmed } = await Swal.fire({
        title: 'Add New Reminder',
        html: `
            <div style="text-align: left;">
                <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Reminder Note: <span style="color:red;">*</span></label>
                <input id="swalReminderText" class="swal2-input" placeholder="e.g. Guitar Class / Check Fees" style="width:100%; margin: 5px 0 15px 0; font-size: 14px; box-sizing: border-box;">
                
                <div style="display:flex; gap:10px; margin-bottom:15px;">
                    <div style="flex:1;">
                        <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Date (Optional):</label>
                        <input id="swalReminderDate" type="date" class="swal2-input" style="width:100%; margin: 5px 0 0 0; font-size: 14px; box-sizing: border-box;" onchange="window.updateReminderDaySwal()">
                    </div>
                    <div style="flex:1;">
                        <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Time (Optional):</label>
                        <input id="swalReminderTime" type="time" class="swal2-input" style="width:100%; margin: 5px 0 0 0; font-size: 14px; box-sizing: border-box;">
                    </div>
                </div>

                <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Day (Optional):</label>
                <select id="swalReminderDay" class="swal2-select" style="width:100%; margin: 5px 0 15px 0; font-size: 14px; box-sizing: border-box;">
                    <option value="">-- Select Day --</option>
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                </select>

                <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Select Student (Optional):</label>
                <input type="text" id="swal-search-rem-student" class="swal2-input" placeholder="🔍 Search student name..." style="width: 100%; margin: 5px 0 10px 0; font-size: 14px; box-sizing: border-box;" onkeyup="window.filterReminderStudentList()">
                <input type="hidden" id="selected-rem-student-id" value="">
                
                <div id="rem-student-list" style="width:100%; max-height: 150px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 8px; background: var(--bg-card); box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                    <div class="rem-student-item" onclick="window.selectReminderStudent('', this)" style="display:flex; align-items:center; padding: 10px; border-bottom: 1px solid var(--border-color); cursor:pointer; background: rgba(99, 102, 241, 0.1); border-left: 4px solid var(--primary);">
                        <div style="width: 35px; height: 35px; border-radius: 50%; background: var(--primary); color: white; display: flex; align-items: center; justify-content: center; margin-right: 12px; font-size: 16px; flex-shrink:0;"><i class="fas fa-users"></i></div>
                        <div style="font-weight: 600; font-size: 14px; color: var(--text-main);">-- General Reminder --</div>
                    </div>
                    ${listHtml}
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Save Reminder',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: '#64748b',
        preConfirm: () => {
            const text = document.getElementById('swalReminderText').value.trim();
            const dateVal = document.getElementById('swalReminderDate').value;
            const timeVal = document.getElementById('swalReminderTime').value;
            const day = document.getElementById('swalReminderDay').value;
            const studentId = document.getElementById('selected-rem-student-id').value;

            if (!text) {
                Swal.showValidationMessage('Reminder Note is mandatory!');
                return false;
            }
            return { text, dateVal, timeVal, day, studentId };
        }
    });

    if (isConfirmed && formValues) {
        reminders.push({ 
            id: Date.now(), 
            text: formValues.text, 
            day: formValues.day || 'General', 
            date: formValues.dateVal,
            time: formValues.timeVal,
            studentId: formValues.studentId 
        }); 
        
        window.renderReminders(); 
        if(typeof window.renderDashboard === 'function') window.renderDashboard(); 
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Reminder Saved!', showConfirmButton: false, timer: 1500 });
        if(typeof window.saveData === 'function') window.saveData().catch(e => console.log(e));
    }
};

window.updateReminderDaySwal = function() {
    const dateVal = document.getElementById('swalReminderDate').value;
    if (dateVal) {
        const date = new Date(dateVal);
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        document.getElementById('swalReminderDay').value = days[date.getDay()];
    }
};

window.renderReminders = function() {
    const listContainer = document.getElementById('reminderListContainer');
    if (!listContainer) return;
    listContainer.innerHTML = '';
    
    // 🟢 রিমাইন্ডারগুলোকে দুটো ভাগে ভাগ করা হচ্ছে: General এবং Scheduled
    const generalReminders = [];
    const scheduledReminders = [];

    reminders.forEach(r => {
        // যদি Date এবং Day দুটোই ফাঁকা বা 'General' হয়, তবে সেটা General রিমাইন্ডার
        if ((!r.date || r.date === "") && (!r.day || r.day === 'General')) {
            generalReminders.push(r);
        } else {
            scheduledReminders.push(r);
        }
    });

    // 🟢 ফাংশন: কার্ডের HTML তৈরি করার জন্য (যাতে কোড বারবার লিখতে না হয়)
    const generateCardHtml = (r) => {
        let dtHtml = "";
        let dateDisplay = r.date ? `${new Date(r.date).toLocaleDateString('en-IN', {day:'2-digit', month:'2-digit', year:'numeric'})}` : '';
        let timeDisplay = r.time ? window.formatTime12H(r.time) : '';
        
        if (dateDisplay || timeDisplay) {
            dtHtml = `<div style="font-size:12.5px; color:var(--text-muted); margin-top:6px; display:flex; align-items:center; gap:8px; font-weight:600; flex-wrap: wrap;">`;
            if(dateDisplay) dtHtml += `<span style="display:flex; align-items:center; gap:4px;"><i class="far fa-calendar-alt" style="color:#ef4444;"></i> ${dateDisplay}</span>`;
            if(dateDisplay && timeDisplay) dtHtml += `<span style="color:var(--border-color);">|</span>`;
            if(timeDisplay) dtHtml += `<span style="display:flex; align-items:center; gap:4px;"><i class="far fa-clock" style="color:#f59e0b;"></i> ${timeDisplay}</span>`;
            dtHtml += `</div>`;
        }

        let studentInfoHtml = '';
        let contactButtonsHtml = '';
        
        if (r.studentId) {
            const student = students.find(s => String(s.id) === String(r.studentId));
            if (student) {
                const photoSrc = student.photo ? student.photo : 'https://via.placeholder.com/40?text=S';
                studentInfoHtml = `<div style="font-size: 15px; color: #0ea5e9; font-weight: 800; margin-top: 10px; display:flex; align-items:center; gap:8px;">
                    <img src="${photoSrc}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover; border: 1px solid #cbd5e1;"> 
                    ${student.name}
                </div>`;
                let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
                
                contactButtonsHtml = `
                <div style="width: 100%; border-top: 1px dashed var(--border-color); margin-top: 15px; margin-bottom: 15px;"></div>
                <div style="display:flex; gap:15px; justify-content:center;">
                    <button onclick="window.callStudent(${student.id})" style="background:#10b981; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3); width:65px; height:65px;" title="Call"><i class="fas fa-phone-alt" style="font-size:26px;"></i></button>
                    <button onclick="window.sendReminderSpecificMsg('wa', ${student.id}, '${r.id}')" style="background:#25D366; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3); width:65px; height:65px;" title="WhatsApp"><i class="fab fa-whatsapp" style="font-size:32px;"></i></button>
                    <button onclick="window.sendReminderSpecificMsg('sms', ${student.id}, '${r.id}')" style="background:#0ea5e9; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3); width:65px; height:65px;" title="SMS"><i class="fas fa-sms" style="font-size:28px;"></i></button>
                </div>`;
            }
        }

        return `
            <div style="position:relative; display: flex; flex-direction: column; background: var(--bg-card); border: 3px solid #f97316; padding: 18px; border-radius: 16px; margin-bottom: 15px; box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
                <button style="position:absolute; top:18px; right:18px; padding:10px 12px; border-radius: 10px; border: none; background: var(--danger); color: white; cursor: pointer; box-shadow:0 4px 6px rgba(0,0,0,0.1); font-size:16px; transition: 0.2s;" onclick="window.deleteReminder('${r.id}')">
                    <i class="fas fa-trash"></i>
                </button>
                <div style="padding-right: 50px;">
                    <div style="font-weight:900; font-size: 20px; color: var(--text-main); line-height: 1.3;">${r.text}</div>
                    ${dtHtml}
                    ${studentInfoHtml}
                </div> 
                ${contactButtonsHtml}
            </div>
        `;
    };

    // 🟢 ধাপ ১: প্রথমে General রিমাইন্ডারগুলো প্রিন্ট করা হচ্ছে (Add Reminder বাটনের ঠিক নিচে)
    if (generalReminders.length > 0) {
        // ঐচ্ছিক: আপনি চাইলে এর ওপরে একটা "General" বা "Others" হেডিং দিতে পারেন। আমি দিইনি, যাতে আপনার ছবির মতো দেখতে লাগে।
        generalReminders.forEach(r => {
            listContainer.insertAdjacentHTML('beforeend', generateCardHtml(r));
        });
    }

    // 🟢 Scheduled রিমাইন্ডারগুলোকে Date এবং Time অনুযায়ী সাজানো হচ্ছে
    scheduledReminders.sort((a, b) => {
        if (a.date && b.date) {
            const dateA = new Date(a.date).getTime();
            const dateB = new Date(b.date).getTime();
            if (dateA !== dateB) return dateA - dateB;
        }
        const timeA = a.time || "23:59"; 
        const timeB = b.time || "23:59";
        return timeA.localeCompare(timeB);
    });

    // 🟢 ধাপ ২: এবার বারের নাম (Day) অনুযায়ী গ্রুপ করে Scheduled রিমাইন্ডারগুলো প্রিন্ট করা হচ্ছে
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    days.forEach(day => {
        const dayRems = scheduledReminders.filter(r => {
            // যদি রিমাইন্ডারের Day দেওয়া থাকে, অথবা Date থেকে পাওয়া Day বারের নামের সাথে মিলে যায়
            if (r.day && r.day !== 'General') return r.day === day;
            if (r.date) {
                const d = new Date(r.date);
                return days[d.getDay()] === day;
            }
            return false;
        });

        if (dayRems.length > 0) {
            // বারের হেডিং (যেমন: THURSDAY)
            const dayHtml = `
                <div style="margin-top:20px; margin-bottom:15px;">
                    <h3 style="color:var(--primary); font-size:18px; font-weight:900; text-transform:uppercase; letter-spacing:1px; margin-bottom:5px;">${day}</h3>
                    <div style="height:2px; background: repeating-linear-gradient(to right, var(--primary) 0, var(--primary) 4px, transparent 4px, transparent 8px); opacity:0.3; width:100%;"></div>
                </div>
            `;
            listContainer.insertAdjacentHTML('beforeend', dayHtml);

            // সেই বারের রিমাইন্ডারগুলো
            dayRems.forEach(r => {
                listContainer.insertAdjacentHTML('beforeend', generateCardHtml(r));
            });
        }
    });

    // 🟢 যদি কোনো রিমাইন্ডারই না থাকে
    if (reminders.length === 0) {
        listContainer.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:30px 0; font-weight:600;">No Reminders Found.</div>`;
    }

// 🟢 আপডেটেড: রিমাইন্ডার থেকে সরাসরি মেসেজ পাঠানোর ফাংশন (Date, Day, Time সহ - No Popup)
window.sendReminderSpecificMsg = function(type, studentId, reminderId) {
    const student = students.find(s => String(s.id) === String(studentId));
    const reminder = reminders.find(r => String(r.id) === String(reminderId));
    
    if (!student || !reminder) return;
    
    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    
    // 🟢 রিমাইন্ডার থেকে ডেট, টাইম এবং বার বের করা হচ্ছে
    let dateStr = reminder.date ? new Date(reminder.date).toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'}) : '';
    let timeStr = reminder.time ? window.formatTime12H(reminder.time) : '';
    let dayStr = reminder.day && reminder.day !== 'General' ? reminder.day : '';

    // 🟢 যদি ডেট, টাইম বা বার কিছু থাকে, তবে সেটা মেসেজে সাজানো হবে
    let timeDetails = '';
    if (dateStr || timeStr || dayStr) {
        timeDetails = `\n\n*Class Schedule:*`;
        if(dateStr) timeDetails += `\n📅 Date: ${dateStr}`;
        if(dayStr) timeDetails += `\n📆 Day: ${dayStr}`;
        if(timeStr) timeDetails += `\n⏰ Time: ${timeStr}`;
    }

    // 🟢 মেসেজের মূল বডি তৈরি
    const msgBody = `Hello ${student.name},\n\nThis is a reminder regarding: *${reminder.text}*${timeDetails}\n\nPlease join on time.\n\nRegards,\nSrikanta Banerjee\n(${instName})`;
    
    let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
    if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;

    // 🟢 সরাসরি মেসেজ পাঠানো (কোনো পপআপ ছাড়া)
    // ... ওপরের msgBody তৈরির কোড ঠিক থাকবে ...

    // 🟢 সরাসরি মেসেজ পাঠানো (মাস্টার ফাংশনের মাধ্যমে)
    window.choosePhoneAndSend(student, type, msgBody);
};

window.deleteReminder = function(id) { 
    reminders = reminders.filter(r => String(r.id) !== String(id)); 
    renderReminders(); 
    if(typeof window.renderDashboard === 'function') window.renderDashboard();
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Reminder deleted!', showConfirmButton: false, timer: 1500 });
    if(typeof window.saveData === 'function') window.saveData().catch(e => console.log(e)); 
};
    // 🟢 NEW: Custom Dropdown Selection Logic
    window.selectCustomDay = function(value, displayText) {
        // মেইন বক্সে টেক্সট আপডেট করা
        const textElement = document.getElementById('selectedDayText');
        textElement.innerHTML = displayText;
        
        // কালার চেঞ্জ করা (Tomorrow হলে প্রাইমারি কালার, অন্য দিন হলে সাধারণ টেক্সট কালার)
        if(value === 'tomorrow') {
            textElement.style.color = 'var(--primary)';
        } else {
            textElement.style.color = 'var(--text-main)';
        }

        // অপশনগুলোর হাইলাইট ঠিক করা
        document.querySelectorAll('.custom-day-option').forEach(el => {
            el.style.borderColor = 'var(--border-color)';
            el.style.color = 'var(--text-main)';
        });
        event.currentTarget.style.borderColor = 'var(--primary)';
        event.currentTarget.style.color = 'var(--primary)';

        // পপআপ বন্ধ করা এবং ডেটা লোড করা
        document.getElementById('customDaySelectorModal').style.display = 'none';
        window.renderDayWiseClasses(value);
    };
    // 🟢 NEW: Day-wise Classes Logic & Custom Reminder
window.renderDayWiseClasses = function(dayValue = 'tomorrow') {
    const listContainer = document.getElementById('tomorrowClassList');
    const countSpan = document.getElementById('tomorrowClassCount');
    
    if (!listContainer) return;

    let targetDayName = dayValue;

    // "tomorrow" সিলেক্ট করা থাকলে আগামীকালের দিন (Day) অটোমেটিক বের করবে
    if (dayValue === 'tomorrow') {
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        targetDayName = days[tomorrow.getDay()];
    }

    // যারা অ্যাক্টিভ এবং যাদের নির্দিষ্ট দিনে ক্লাস আছে তাদের ফিল্টার করা
    let upcomingStudents = students.filter(s => window.isStudentCurrentlyActive(s) && s.class_day === targetDayName);
    
    // ক্লাসের সময় অনুযায়ী (Time) সর্ট করা (সকাল থেকে রাত)
    upcomingStudents.sort((a, b) => {
        const timeA = a.class_time || "23:59";
        const timeB = b.class_time || "23:59";
        return timeA.localeCompare(timeB);
    });

    if (upcomingStudents.length > 0) {
        listContainer.innerHTML = '';
        if (countSpan) countSpan.textContent = upcomingStudents.length;
        
        // 🟢 ইনস্টিটিউটের নাম সেট করা
        const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';

        upcomingStudents.forEach(s => {
            const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
            let timeDisplay = s.class_time ? window.formatTime12H(s.class_time) : 'your scheduled time';
            
            let phoneStr = s.phone ? s.phone.replace(/[^0-9]/g, '') : '';
            let waPhone = (phoneStr.length === 10) ? '91' + phoneStr : phoneStr;
            
            // 🟢 আপনার দেওয়া নতুন রিমাইন্ডার মেসেজ ফরম্যাট (Regards, Srikanta Banerjee + Institute Name)
            let msgDayText = dayValue === 'tomorrow' ? 'tomorrow' : `on ${targetDayName}`;
            const msgBody = `Reminder: Hello ${s.name}, you have a ${s.class || 'Music'} class ${msgDayText} at ${timeDisplay}. Please be on time.\n\nRegards,\nSrikanta Banerjee\n(${instName})`;

            let contactButtons = '';
            if (phoneStr) {
                // 🟢 NEW: লিংকের বদলে বাটন ব্যবহার করা হলো, যাতে ক্লিক করলে ডেট সিলেক্ট করার পপআপ আসে
                contactButtons = `
                    <div style="display:flex; gap:6px; align-items:center;">
                        <button onclick="window.callStudent(${s.id})" title="Call" style="width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; background:#059669; color:#fff; border-radius:6px; border:none; cursor:pointer; box-shadow: 0 2px 4px rgba(5, 150, 105, 0.2);"><i class="fas fa-phone-alt"></i></button>
                        
                        <button onclick="window.sendClassReminderWithDate('wa', ${s.id}, '${targetDayName}', '${timeDisplay}')" title="WhatsApp" style="width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; background:#25D366; color:#fff; border-radius:6px; border:none; cursor:pointer; box-shadow: 0 2px 4px rgba(37, 211, 102, 0.2);"><i class="fab fa-whatsapp" style="font-size:16px;"></i></button>
                        
                        <button onclick="window.sendClassReminderWithDate('sms', ${s.id}, '${targetDayName}', '${timeDisplay}')" title="SMS" style="width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; background:#0ea5e9; color:#fff; border-radius:6px; border:none; cursor:pointer; box-shadow: 0 2px 4px rgba(14, 165, 233, 0.2);"><i class="fas fa-sms"></i></button>
                    </div>
                `;
            }

            listContainer.innerHTML += `
                <div style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-card); padding: 10px; border-radius: 10px; border: 1px solid var(--border-color); border-left: 4px solid var(--info); box-shadow: 0 2px 5px rgba(0,0,0,0.03); margin-bottom: 8px;">
                    <div style="display: flex; align-items: center; gap: 10px; flex: 1; cursor: pointer;" onclick="showStudentDetails(${s.id})">
                        <img src="${photoSrc}" style="width: 42px; height: 42px; border-radius: 50%; object-fit: cover; border: 1px solid #cbd5e1;">
                        <div style="line-height: 1.3;">
                            <div style="font-weight: 700; font-size: 14px; color: var(--text-main);">${s.name}</div>
                            <div style="font-size: 11px; color: var(--text-muted); font-weight: 600; margin-top: 2px;">
                                ${s.class || 'Music'} | <span style="color: var(--primary);"><i class="far fa-clock"></i> ${timeDisplay}</span>
                            </div>
                        </div>
                    </div>
                    ${contactButtons}
                </div>
            `;
        });
    } else {
        if (countSpan) countSpan.textContent = '0';
        let emptyMsg = dayValue === 'tomorrow' ? 'No classes scheduled for tomorrow.' : `No classes scheduled for ${targetDayName}.`;
        listContainer.innerHTML = `<div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: bold;">${emptyMsg}</div>`;
    }
};
    
    // পেজ লোড হওয়ার সাথে সাথে ডিফল্টভাবে 'tomorrow' সিলেক্ট করে লিস্ট দেখানো
    const daySelector = document.getElementById('classDaySelector');
    if (daySelector) {
        daySelector.value = 'tomorrow';
        window.renderDayWiseClasses('tomorrow');
    }
}

function renderDashboard() { 
    // 🟢 Open Leaderboard Modal Function
    window.openLeaderboardModal = function() {
        document.getElementById('leaderboardModal').style.display = 'flex';
        window.renderPracticeLeaderboard(); // পপআপ খোলার সাথে সাথে লিস্ট লোড হবে
    };
    if (typeof window.renderPracticeLeaderboard === 'function') {
        window.renderPracticeLeaderboard();
    }
    if (!document.getElementById('createExamBtn')) {
    document.getElementById('studentStatsSummary').parentElement.insertAdjacentHTML('beforeend', '<button id="createExamBtn" onclick="window.openCreateOnlineExamModal()" style="width:100%; margin-top:10px; padding:12px; border-radius:10px; background:#10b981; color:white; font-weight:bold; border:none; cursor:pointer;"><i class="fas fa-edit"></i> Create Online Exam</button>');
}
    const activeStudents = students.filter(s => isStudentCurrentlyActive(s)); 
    document.getElementById('studentStatsSummary').innerHTML = `<div class="clickable-stat" onclick="showCategoryList('active')"><h4>Active</h4><p class="summary-collected">${activeStudents.length}</p></div><div class="clickable-stat" onclick="showCategoryList('inactive')"><h4>Inactive</h4><p class="summary-due">${students.length - activeStudents.length}</p></div><div><h4>Total</h4><p class="summary-total" style="color:var(--text-main);">${students.length}</p></div>`; 
    // 🟢 Add Exam Rankings Button to Dashboard
    if (!document.getElementById('examRankBtn')) {
        const statsSummaryDiv = document.getElementById('studentStatsSummary');
        if(statsSummaryDiv && statsSummaryDiv.parentElement) {
            statsSummaryDiv.parentElement.insertAdjacentHTML('beforeend', '<button id="examRankBtn" onclick="window.openExamRankingModal()" style="width:100%; margin-top:15px; padding:12px; border-radius:10px; background:linear-gradient(135deg, #8b5cf6, #6366f1); color:white; font-weight:bold; border:none; box-shadow:0 4px 6px rgba(139,92,246,0.3); cursor:pointer;"><i class="fas fa-trophy"></i> View Exam Rankings & Publish</button>');
        }
    }
    
    const birthdayBox = document.getElementById('birthdayAlertBox'); const birthdayList = document.getElementById('birthdayList'); 
    const currentYearForCheck = new Date().getFullYear();
    const birthdayStudents = activeStudents.filter(s => 
        checkBirthday(s.dob) && 
        !dismissedBirthdays.includes(`${s.id}_${currentYearForCheck}`)
    ); 
    if (birthdayStudents.length > 0) { birthdayList.innerHTML = ''; birthdayStudents.forEach(s => { birthdayList.innerHTML += `<div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-input); padding:10px; border-radius:8px; margin-bottom:5px; border:1px solid #ffe4e6; color:var(--text-main);"><div style="display:flex; align-items:center;"><img src="${s.photo || 'https://via.placeholder.com/40?text=S'}" style="width:40px; height:40px; border-radius:50%; margin-right:10px; object-fit:cover; border: 2px solid #000 !important;"><div><strong>${s.name}</strong><br><span style="font-size:11px; color:var(--text-muted);">${s.class || 'Student'}</span></div></div><div style="display:flex; gap:5px;"><button class="btn-whatsapp btn-like" onclick="sendBirthdayWish('wa', ${s.id})"><i class="fab fa-whatsapp"></i></button><button class="btn-sms btn-like" onclick="sendBirthdayWish('sms', ${s.id})"><i class="fas fa-sms"></i></button><button class="btn-success btn-like" onclick="dismissBirthday(${s.id})" title="Dismiss"><i class="fas fa-check"></i></button></div></div>`; }); birthdayBox.style.display = 'block'; } else { birthdayBox.style.display = 'none'; }
    
// =========================================================
    // 🟢 NEW: 14 Days Absent Alert Logic (Themed & Scrollable)
    // =========================================================
    let absentBox = document.getElementById('longAbsentAlertBox');
    if (!absentBox) {
        absentBox = document.createElement('div');
        absentBox.id = 'longAbsentAlertBox';
        if (birthdayBox && birthdayBox.parentNode) {
            birthdayBox.parentNode.insertBefore(absentBox, birthdayBox.nextSibling);
        }
    }
    
    const todayForAbs = new Date();
    todayForAbs.setHours(0,0,0,0);
    let longAbsentees = [];

    activeStudents.forEach(s => {
        let lastPresentTime = 0;
        // Find last present date
        for(const date in attendance) {
            const entry = attendance[date][s.id];
            const status = (typeof entry === 'object' && entry !== null) ? entry.status : entry;
            if(status === 'present') {
                const dTime = new Date(date).getTime();
                if(dTime > lastPresentTime) {
                    lastPresentTime = dTime;
                }
            }
        }
        
        let daysAbsent = 0;
        if (lastPresentTime > 0) {
            daysAbsent = Math.floor((todayForAbs.getTime() - lastPresentTime) / (1000 * 3600 * 24));
        } else {
            // যদি একবারও ক্লাসে না এসে থাকে, তবে জয়েনিং ডেট থেকে হিসেব হবে
            const joinTime = new Date(s.joining_date).getTime();
            daysAbsent = Math.floor((todayForAbs.getTime() - joinTime) / (1000 * 3600 * 24));
        }

        // চেক করা হচ্ছে গত ১৪ দিনের মধ্যে তাকে কল/মেসেজ করা হয়েছে কি না
        let recentlyContacted = false;
        if (s.last_absent_contacted) {
            const contactTime = new Date(s.last_absent_contacted).getTime();
            const daysSinceContact = Math.floor((todayForAbs.getTime() - contactTime) / (1000 * 3600 * 24));
            if (daysSinceContact < 14) recentlyContacted = true; // ১৪ দিনের মধ্যে মার্ক করা থাকলে আর দেখাবে না
        }

        // ১৪ দিন পার হলে লিস্টে যোগ হবে
        if (daysAbsent >= 14 && !recentlyContacted) {
            longAbsentees.push({ student: s, days: daysAbsent });
        }
    });

    if (longAbsentees.length > 0) {
        longAbsentees.sort((a,b) => b.days - a.days); // যারা সবচেয়ে বেশি দিন আসেনি তারা ওপরে থাকবে
        
        // 🟢 থিম অনুযায়ী ব্যাকগ্রাউন্ড কালার এবং স্ক্রলিং ডিভ (max-height 220px)
        let absentHtml = `
        <div style="background: var(--bg-card); padding: 15px; border-radius: 12px; margin-top: 15px; border: 1px dashed var(--danger); box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
            <h4 style="margin: 0 0 10px 0; color: var(--danger); font-size: 14px; display: flex; align-items: center; gap: 6px;">
                <i class="fas fa-user-clock fa-shake"></i> 14+ Days Absent Alert
            </h4>
            <div class="scroller-box" style="display: flex; flex-direction: column; gap: 8px; max-height: 220px; overflow-y: auto; padding-right: 5px;">
        `;

        longAbsentees.forEach(item => {
            const st = item.student;
            const photoSrc = st.photo || 'https://via.placeholder.com/40?text=S';
            absentHtml += `
                <div style="display:flex; align-items:center; justify-content:space-between; background: var(--bg-input); padding:10px; border-radius:8px; border-left: 4px solid var(--danger); border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color);">
                    <div style="display:flex; align-items:center; gap: 10px; cursor: pointer; flex: 1;" onclick="showStudentDetails(${st.id})">
                        <img src="${photoSrc}" style="width:35px; height:35px; border-radius:50%; object-fit:cover; border: 1px solid var(--border-color);">
                        <div style="line-height: 1.2;">
                            <strong style="color: var(--text-main); font-size:13px;">${st.name}</strong><br>
                            <span style="font-size:10.5px; color: var(--danger); font-weight:700;">Absent for ${item.days} days</span>
                        </div>
                    </div>
                    
                    <div style="display:flex; gap: 5px; align-items:center;">
                        <button onclick="window.callStudent(${st.id})" style="background: var(--info); color:white; border:none; padding:8px 10px; border-radius:6px; font-size:13px; cursor:pointer; display:flex; align-items:center; justify-content:center;" title="Call">
                            <i class="fas fa-phone-alt"></i>
                        </button>
                        <button onclick="window.sendAbsentAlertMsg('wa', ${st.id}, ${item.days})" style="background:#25D366; color:white; border:none; padding:8px 10px; border-radius:6px; font-size:14px; cursor:pointer;" title="WhatsApp">
                            <i class="fab fa-whatsapp"></i>
                        </button>
                        <button onclick="window.sendAbsentAlertMsg('sms', ${st.id}, ${item.days})" style="background: var(--warning); color:white; border:none; padding:8px 10px; border-radius:6px; font-size:13px; cursor:pointer;" title="SMS">
                            <i class="fas fa-sms"></i>
                        </button>
                        <button onclick="window.markAbsentContacted(${st.id})" style="background: var(--success); color:white; border:none; padding:8px 10px; border-radius:6px; font-size:13px; cursor:pointer; margin-left:2px;" title="Mark Complete">
                            <i class="fas fa-check-circle"></i>
                        </button>
                    </div>
                </div>
            `;
        });

        absentHtml += `</div></div>`;
        absentBox.innerHTML = absentHtml;
        absentBox.style.display = 'block';
    } else {
        if(absentBox) absentBox.style.display = 'none';
    }
// 🟢 NEW: Today's Practice Logs Logic (Themed, Clickable & Fixed Popup)
    const pracBox = document.getElementById('todaysPracticeBox');
    const pracList = document.getElementById('todaysPracticeList');
    const pracCountEl = document.getElementById('todaysPracticeCount');
    const todayDateStr = new Date().toLocaleDateString('en-IN');
    let todaysLogs = [];

    // 🟢 ম্যাজিক: পপআপের কোডটা এখানেই অ্যাড করে দিলাম যাতে আর Error না আসে!
window.showTodaysPracticingStudentsModal = function() {
    const todayDateStr = new Date().toLocaleDateString('en-IN');
    let practicedStudentIds = new Set();
    
    // আজকের দিনে যারা প্র্যাকটিস করেছে তাদের আইডিগুলো খোঁজা
    students.forEach(s => {
        if(s.practice_log && s.practice_log.length > 0) {
            if(s.practice_log.some(log => log.date === todayDateStr)) {
                practicedStudentIds.add(s.id);
            }
        }
    });

    if (practicedStudentIds.size === 0) return;

    let listHtml = '<div style="max-height: 65vh; overflow-y: auto; text-align: left; padding: 2px;">';
    
    practicedStudentIds.forEach(id => { 
        const s = students.find(student => student.id === id);
        if (s) {
            const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/60?text=S';
            
            let timeDisplay = ''; 
            if(s.class_time) { 
                const [h, m] = s.class_time.split(':'); 
                const ampm = h >= 12 ? 'PM' : 'AM'; 
                const h12 = h % 12 || 12; 
                timeDisplay = `${h12}:${m} ${ampm}`; 
            } 
            const classSchedule = (s.class_day || s.class_time) ? `${s.class_day || ''} ${timeDisplay}`.trim() : '';

            // 🟢 z-index ফিক্স করা হয়েছে: setTimeout ব্যবহার করে প্রোফাইলটি পপআপের উপরে ওপেন করা হচ্ছে।
            listHtml += `
            <div style="border: 1px solid var(--border-color); border-radius: 10px; padding: 12px; margin-bottom: 12px; background: var(--bg-card); box-shadow: 0 2px 4px rgba(0,0,0,0.04);">
                
                <div style="font-size: 14px; color: var(--text-main); margin-bottom: 8px; font-weight: bold;">#${s.serial_no}</div>
                
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                    <img src="${photoSrc}" onclick="showStudentDetails(${s.id}); setTimeout(() => { document.getElementById('studentDetailsModal').style.zIndex='999999'; }, 50);" style="width: 45px; height: 45px; border-radius: 50%; border: 2px solid var(--primary); object-fit: cover; flex-shrink: 0; cursor: pointer;">
                    
                    <div style="line-height: 1.3;">
                        <div onclick="showStudentDetails(${s.id}); setTimeout(() => { document.getElementById('studentDetailsModal').style.zIndex='999999'; }, 50);" style="font-size: 15px; font-weight: bold; color: var(--text-main); cursor: pointer;">${s.name}</div>
                        <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${s.phone || 'N/A'}</div>
                        <div style="font-size: 11px; color: var(--text-muted);">${classSchedule}</div>
                    </div>
                </div>

                <div style="display: flex; flex-direction: row; gap: 5px; width: 100%;">
                    <a href="tel:${s.phone}" style="flex: 1; background: var(--info); color: white; padding: 6px 0; border-radius: 6px; text-decoration: none; font-size: 12px; font-weight: 600; text-align: center; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        <i class="fas fa-phone-alt"></i> Call
                    </a>
                    
                    <button onclick="window.sendGeneralMsg('wa', ${s.id})" style="flex: 1; background: #25D366; color: white; border: none; padding: 6px 0; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        <i class="fab fa-whatsapp"></i> WA
                    </button>
                    
                    <button onclick="window.sendGeneralMsg('sms', ${s.id})" style="flex: 1; background: var(--warning); color: white; border: none; padding: 6px 0; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        <i class="fas fa-sms"></i> SMS
                    </button>
                </div>
            </div>`;
        }
    }); 
    
    listHtml += '</div>';

    Swal.fire({
        title: `<div style="text-align: left; font-size: 16px; font-weight: 800; color: var(--text-main); border-bottom: 1px solid var(--border-color); padding-bottom: 8px; margin-bottom: 5px;">Today's Practice (${practicedStudentIds.size} Students)</div>`,
        html: listHtml,
        showConfirmButton: false,
        showCloseButton: true,
        background: 'var(--bg-body)',
        width: '95%',
        padding: '10px'
    });
};

    students.forEach(s => {
        if(s.practice_log && s.practice_log.length > 0) {
            s.practice_log.forEach(log => {
                if(log.date === todayDateStr) {
                    todaysLogs.push({
                        studentId: s.id,
                        studentName: s.name,
                        studentPhoto: s.photo,
                        topic: log.topic,
                        minutes: log.minutes,
                        time: log.time
                    });
                }
            });
        }
    });

    // লেটেস্ট লগ (Latest Update) সবার উপরে দেখানোর লজিক
    todaysLogs.sort((a, b) => {
        const parseTime = (t) => {
            if (!t) return 0;
            const match = t.match(/(\d+):(\d+)\s*(AM|PM)/i);
            if (!match) return 0;
            let h = parseInt(match[1]);
            let m = parseInt(match[2]);
            let ampm = match[3].toUpperCase();
            if (h === 12) h = 0;
            if (ampm === 'PM') h += 12;
            return h * 60 + m;
        };
        return parseTime(b.time) - parseTime(a.time); 
    });

    const uniquePracticingStudents = [...new Set(todaysLogs.map(item => item.studentId))];

    if(todaysLogs.length > 0) {
        if(pracCountEl) {
            // 🟢 বক্স সরিয়ে শুধু ব্র্যাকেট এবং নাম্বার আপডেট করা হলো
            pracCountEl.innerHTML = `( ${uniquePracticingStudents.length} )`;
        }

        pracList.innerHTML = '';
        todaysLogs.forEach(log => {
            const photoSrc = log.studentPhoto ? log.studentPhoto : 'https://via.placeholder.com/40?text=S';
            pracList.innerHTML += `
            <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-card); padding:6px 10px; border-radius:8px; margin-bottom:6px; border:1px solid var(--border-color); border-left: 4px solid var(--primary); box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                <div style="display:flex; align-items:center; gap:8px;">
                    <img src="${photoSrc}" style="width:30px; height:30px; border-radius:50%; object-fit:cover; border:1px solid #cbd5e1; cursor:pointer;" onclick="showStudentDetails(${log.studentId})">
                    <div>
                        <div style="font-weight:800; font-size:13px; color:var(--primary); cursor:pointer; line-height: 1.1;" onclick="showStudentDetails(${log.studentId})">${log.studentName}</div>
                        <div style="font-size:10px; color:var(--text-muted); margin-top: 3px;">
                            <i class="fas fa-book" style="color:var(--primary);"></i> ${log.topic} &nbsp; 
                            <i class="far fa-clock" style="color:var(--primary);"></i> ${log.time}
                        </div>
                    </div>
                </div>
                <div style="background:var(--primary); color:white; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:bold; white-space: nowrap;">
                    ${log.minutes} mins
                </div>
            </div>
            `;
        });
        pracBox.style.display = 'block';
    } else {
        pracBox.style.display = 'none';
    }
    // 🟢 END: Practice Logs Logic last up
    
    const classCounts = activeStudents.reduce((acc, student) => { const className = student.class ? student.class.trim() : 'Unassigned'; acc[className] = (acc[className] || 0) + 1; return acc; }, {}); const classListEl = document.getElementById('classStrengthList'); classListEl.innerHTML = ''; Object.entries(classCounts).sort().forEach(([className, count]) => { classListEl.innerHTML += `<li onclick="showClassStudents('${className}')" style="cursor:pointer; color:var(--text-main);"><strong>${className}:</strong> <span>${count} students</span></li>`; }); 
    
    let monthlyCollected = 0, monthlyDueAmount = 0, yearlyCollected = 0, yearlyDueAmount = 0; 
    let monthlyPaidCount = 0, monthlyDueCount = 0; 
    const currentYear = new Date().getFullYear(), currentMonthStr = `${currentYear}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}`; 
    
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]; const todayName = days[new Date().getDay()]; const todaysReminders = reminders.filter(r => r.day === todayName);
    const rBox = document.getElementById('dashboardRemindersBox'); 
    const rList = document.getElementById('dashboardReminderList'); 

    if(todaysReminders.length > 0) { 
        rList.innerHTML = ''; 
        rBox.style.display = 'block'; 
        rBox.style.background = 'transparent'; 
        rBox.style.boxShadow = 'none';
        rBox.style.border = 'none';
        rBox.style.padding = '0';
        
        todaysReminders.forEach(r => { 
            let contactHtml = '';
            if (r.studentId) {
                const student = students.find(s => String(s.id) === String(r.studentId));
                if (student) {
                    let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
                    contactHtml = `
                    <div style="width: 100%; border-top: 1px dashed rgba(255,255,255,0.2); margin-top: 15px; margin-bottom: 15px;"></div>
                    <div style="display:flex; gap:10px; justify-content:center;">
                        <button onclick="window.callStudent(${student.id})" style="flex:1; background:#10b981; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3);"><i class="fas fa-phone-alt" style="font-size:22px;"></i></button>
                        <button onclick="window.sendReminderSpecificMsg('wa', ${student.id}, '${r.id}')" style="flex:1; background:#22c55e; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3);"><i class="fab fa-whatsapp" style="font-size:26px;"></i></button>
                        <button onclick="window.sendReminderSpecificMsg('sms', ${student.id}, '${r.id}')" style="flex:1; background:#0ea5e9; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3);"><i class="fas fa-sms" style="font-size:22px;"></i></button>
                    </div>`;
                }
            }

            const cardHtml = `
                <div style="position:relative; display: flex; flex-direction: column; background: #2e1065; border: 1px solid #4c1d95; border-left: 8px solid #f59e0b; padding: 18px; border-radius: 16px; margin-bottom: 15px; box-shadow: 0 8px 15px rgba(0,0,0,0.15);">
                    <button style="position:absolute; top:18px; right:18px; padding:10px 12px; border-radius: 10px; border: none; background: #ef4444; color: white; cursor: pointer; box-shadow:0 4px 6px rgba(0,0,0,0.3); font-size:16px;" onclick="window.markReminderDone('${r.id}')">
                        <i class="fas fa-check"></i>
                    </button>
                    <div style="padding-right: 50px;">
                        <div style="font-weight:900; font-size: 18px; color: #ffffff; line-height: 1.3;">${r.text}</div>
                    </div> 
                    ${contactHtml}
                </div>
            `;
            rList.insertAdjacentHTML('beforeend', cardHtml);
        }); 
    } else { 
        rBox.style.display = 'none'; 
    }
    
    students.forEach(student => { 
        for (let i = 0; i < 12; i++) { 
            const monthStr = `${currentYear}-${(i + 1).toString().padStart(2, '0')}`; 
            if (wasStudentActiveDuringMonth(student, monthStr)) { 
                if (fees[monthStr]?.[student.id]?.status === 'paid') { 
                    if (monthStr === currentMonthStr) {
                        monthlyCollected += fees[monthStr][student.id].amount; 
                        monthlyPaidCount++; 
                    }
                    yearlyCollected += fees[monthStr][student.id].amount; 
                } else if (isMonthDue(monthStr)) { 
                    const studentFee = student.fee_amount || DEFAULT_FEE; 
                    if (monthStr === currentMonthStr) {
                        monthlyDueAmount += studentFee; 
                        monthlyDueCount++; 
                    }
                    yearlyDueAmount += studentFee; 
                } 
            } 
        } 
    });

    document.getElementById('dashboardYearlySummary').innerHTML = `<div onclick="showYearlyBreakdown('collected', '${currentYear}')" style="cursor:pointer;"><h4>Yearly Collected</h4><p class="summary-collected">₹${yearlyCollected}</p></div><div onclick="showYearlyBreakdown('due', '${currentYear}')" style="cursor:pointer;"><h4>Yearly Due (Active)</h4><p class="summary-due">₹${yearlyDueAmount}</p></div>`; 
    
    document.getElementById('financeOverviewNumbers').innerHTML = `
        <div onclick="showFeeBreakdown('collected')">
            <h4 style="line-height: 1.4; margin-bottom: 8px;">Collected <br><span style="font-size: 10px; text-transform: none; font-weight: 500; color: var(--secondary);">(${monthlyPaidCount} Students)</span></h4>
            <p class="summary-collected">₹${monthlyCollected}</p>
        </div>
        <div onclick="showFeeBreakdown('due')">
            <h4 style="line-height: 1.4; margin-bottom: 8px;">Due <br><span style="font-size: 10px; text-transform: none; font-weight: 500; color: var(--secondary);">(${monthlyDueCount} Students)</span></h4>
            <p class="summary-due">₹${monthlyDueAmount}</p>
        </div>`;

    const dueTableBody = document.querySelector('#dueFeeTable tbody'); const dueMessageEl = document.getElementById('dueFeeMessage'); dueTableBody.innerHTML = ''; 
    
    const defaulters = students.filter(s => isStudentCurrentlyActive(s)).map(s => { return { student: s, months: getDueMonthsList(s.id) }; }).filter(item => item.months.length > 0); 
    
    if (defaulters.length === 0) { 
        dueMessageEl.textContent = "No pending dues."; 
    } else { 
        dueMessageEl.textContent = `(${defaulters.length}) students have pending dues.`; 
        defaulters.sort((a, b) => b.months.length - a.months.length);
        defaulters.forEach(item => { 
            const monthsStr = item.months.join(", "); 
            const studentHtml = getStudentHtml(item.student); 
            const dueDisplay = `<div style="margin-top:5px; font-size:11px; color:#dc2626; font-weight:600; line-height:1.4;">Due: ${monthsStr}</div>`; 
            
            const oldestDueMonthRaw = getOldestUnpaidMonth(item.student.id, currentMonthStr); 
            
            const payBtn = `<button class="btn-success btn-like" onclick="openFeeModal(${item.student.id}, '${oldestDueMonthRaw}')" style="padding: 4px 8px; font-size: 11px; margin: 2px;"><i class="fas fa-rupee-sign"></i> Pay</button>`;
            
            const contactBtns = getContactButtons(item.student.id, oldestDueMonthRaw); 
            
            dueTableBody.innerHTML += `<tr>
                <td>${studentHtml}${dueDisplay}</td>
                <td class="action-buttons">
                    ${payBtn} 
                    ${contactBtns}
                </td>
            </tr>`; 
        }); 
    }
    
    const ctx = document.getElementById('financeChart').getContext('2d'); if (financeChartInstance) financeChartInstance.destroy(); financeChartInstance = new Chart(ctx, { type: 'doughnut', data: { labels: ['Collected', 'Due'], datasets: [{ data: [monthlyCollected, monthlyDueAmount], backgroundColor: ['#28a745', '#dc3545'], hoverOffset: 4 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: getComputedStyle(document.body).getPropertyValue('--text-main') } }, title: { display: true, text: `Summary for ${formatMonthYear(currentMonthStr)}`, color: getComputedStyle(document.body).getPropertyValue('--text-main') } } } });
}

function getMonthStrFromFormat(formattedMonth) { const parts = formattedMonth.split(' '); if (parts.length !== 2) return null; const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]; const monthIndex = monthNames.findIndex(name => name === parts[0]); if (monthIndex === -1) return null; const month = (monthIndex + 1).toString().padStart(2, '0'); const year = parts[1]; return `${year}-${month}`; }

function addPageFooter(doc, dateStr) {
    const pageCount = doc.getNumberOfPages();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const footerY = pageHeight - 20; 

    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);

        if (instituteLogo) {
            doc.saveGraphicsState();
            doc.setGState(new doc.GState({ opacity: 0.05 })); 
            const imgSize = 100;
            doc.addImage(instituteLogo, 'JPEG', (pageWidth - imgSize) / 2, (pageHeight - imgSize) / 2, imgSize, imgSize);
            doc.restoreGraphicsState();
        }

        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(50);
        doc.text(`Generated Date: ${dateStr}`, margin, footerY + 5);
        
        doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, footerY + 15, { align: 'center' });

        if (authorizedSignature) {
            doc.addImage(authorizedSignature, 'PNG', pageWidth - 50, footerY - 10, 35, 12);
        }
        
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.text("Authorized Signature", pageWidth - 15, footerY + 5, { align: "right" });
        doc.setFont("helvetica", "italic");
        doc.text(`(${MY_NAME})`, pageWidth - 15, footerY + 9, { align: "right" });
    }
}

// ==========================================
// 🟢 STUDENT PROFILE PDF CHOOSER (A4 + MOBILE)
// ==========================================
function exportStudentDetailsAsPDF(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    Swal.fire({
        title: '<div style="font-size:19px; font-weight:800; color:var(--text-main);"><i class="fas fa-file-pdf" style="color:var(--danger);"></i> Select PDF Format</div>',
        html: `
            <p style="font-size:13px; color:var(--text-muted); margin: 0 0 16px 0;">
                <b>${student.name}</b>-এর প্রোফাইল PDF কোন সাইজে বানাবেন?
            </p>
            <div style="display:flex; flex-direction:column; gap:10px;">
                <button onclick="Swal.close(); setTimeout(() => window.generateStudentProfileA4PDF(${studentId}), 150);" style="width:100%; padding:13px; border:none; border-radius:10px; background:var(--primary); color:#fff; font-size:14px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 3px 8px rgba(0,0,0,0.12);">
                    <i class="fas fa-print"></i> A4 PDF (আগের মতো)
                </button>
                <button onclick="Swal.close(); setTimeout(() => window.generateStudentProfileMobilePDF(${studentId}), 150);" style="width:100%; padding:13px; border:none; border-radius:10px; background:#10b981; color:#fff; font-size:14px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 3px 8px rgba(16,185,129,0.25);">
                    <i class="fas fa-mobile-alt"></i> Mobile PDF (মোবাইল ভিউ)
                </button>
            </div>
        `,
        showConfirmButton: false,
        showCloseButton: true,
        background: 'var(--bg-card)',
        didOpen: () => {
            const c = Swal.getContainer();
            if (c) c.style.zIndex = '9999999';
        }
    });
}

// ==========================================
// 🟢 SYSTEM 1: ORIGINAL A4 PDF (আগের মতোই)
// ==========================================
window.generateStudentProfileA4PDF = function(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const currentDate = new Date().toLocaleDateString('en-IN');

    let y = 20;
    const leftMargin = 15;
    const lineHeight = 7;

    if (instituteLogo) {
        const logoSize = 20;
        doc.addImage(instituteLogo, 'JPEG', leftMargin, 15, logoSize, logoSize);
    }

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);

    const titleLines = doc.splitTextToSize(INSTITUTE_NAME, 130);
    const titleY = 20;

    doc.text(titleLines, pageWidth / 2, titleY, { align: 'center' });
    y += (titleLines.length * 8) + 8;

    doc.setFontSize(14);
    doc.setTextColor(80);
    doc.text("STUDENT PROFILE REPORT", pageWidth / 2, y, { align: 'center' });
    y += 8;

    doc.setDrawColor(100);
    doc.setLineWidth(0.5);
    doc.line(leftMargin, y, pageWidth - leftMargin, y);
    y += 15;

    if (student.photo) {
        const photoSize = 35;
        const photoX = pageWidth - leftMargin - photoSize;
        const photoY = y;
        doc.addImage(student.photo, 'JPEG', photoX, photoY, photoSize, photoSize);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(1.0);
        doc.rect(photoX, photoY, photoSize, photoSize);
    } else {
        doc.setDrawColor(200);
        doc.setFillColor(240);
        doc.rect(pageWidth - leftMargin - 35, y, 35, 35, 'FD');
        doc.setFontSize(8);
        doc.text("No Photo", pageWidth - leftMargin - 17.5, y + 17.5, { align: 'center' });
    }

    doc.setFontSize(11);
    doc.setTextColor(0);
    const addInfo = (label, value) => {
        doc.setFont("helvetica", "bold");
        doc.text(label, leftMargin, y);
        doc.setFont("helvetica", "normal");
        doc.text(value || 'N/A', leftMargin + 35, y);
        y += lineHeight;
    };

    addInfo("Name:", student.name);
    addInfo("Gender:", student.gender || 'Not Set');
    addInfo("ID No:", student.serial_no.toString());
    addInfo("Class:", student.class);
    const feeTypePdf = student.fee_type === 'per_class' ? '/ Class' : '/ Month';
    addInfo("Fees:", `Rs. ${student.fee_amount || DEFAULT_FEE} ${feeTypePdf}`);
    addInfo("Joined:", new Date(student.joining_date).toLocaleDateString('en-IN'));

    if (student.status && student.status.history && student.status.history.length > 0) {
        const sortedHistory = [...student.status.history].sort((a, b) => new Date(b.date) - new Date(a.date));

        if (sortedHistory[0].status === 'Inactive') {
            const inactiveDate = new Date(sortedHistory[0].date);
            const today = new Date();

            let yr = today.getFullYear() - inactiveDate.getFullYear();
            let mn = today.getMonth() - inactiveDate.getMonth();
            let d = today.getDate() - inactiveDate.getDate();
            if (d < 0) { mn--; const lm = new Date(today.getFullYear(), today.getMonth(), 0); d += lm.getDate(); }
            if (mn < 0) { yr--; mn += 12; }

            let dur = [];
            if (yr > 0) dur.push(yr + ' Yrs');
            if (mn > 0) dur.push(mn + ' Mths');
            if (d > 0) dur.push(d + ' Days');
            if (dur.length === 0) dur.push('Today');

            doc.setTextColor(220, 38, 38);
            doc.setFont("helvetica", "bold");
            doc.text("Status:", leftMargin, y);
            doc.setFont("helvetica", "normal");
            doc.text(`Inactive From ${inactiveDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })} (Duration: ${dur.join(', ')})`, leftMargin + 35, y);
            doc.setTextColor(0);
            y += lineHeight;
        }
        else if (sortedHistory[0].status === 'Active' && sortedHistory.length > 1 && sortedHistory[1].status === 'Inactive') {
            const reactivatedDate = new Date(sortedHistory[0].date);
            const inactiveDate = new Date(sortedHistory[1].date);

            let yr = reactivatedDate.getFullYear() - inactiveDate.getFullYear();
            let mn = reactivatedDate.getMonth() - inactiveDate.getMonth();
            let d = reactivatedDate.getDate() - inactiveDate.getDate();
            if (d < 0) { mn--; const lm = new Date(reactivatedDate.getFullYear(), reactivatedDate.getMonth(), 0); d += lm.getDate(); }
            if (mn < 0) { yr--; mn += 12; }

            let dur = [];
            if (yr > 0) dur.push(yr + ' Yrs');
            if (mn > 0) dur.push(mn + ' Mths');
            if (d > 0) dur.push(d + ' Days');
            if (dur.length === 0) dur.push('0 Days');

            const startStr = inactiveDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
            const endStr = reactivatedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });

            doc.setTextColor(180, 83, 9);
            doc.setFont("helvetica", "bold");
            doc.text("Past Inactive:", leftMargin, y);
            doc.setFont("helvetica", "normal");
            doc.text(`${startStr} to ${endStr} (${dur.join(', ')})`, leftMargin + 35, y);
            doc.setTextColor(0);
            y += lineHeight;
        }
    }
    y += 5;

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Contact Info", leftMargin, y);
    y += 8;

    doc.setFontSize(11);
    addInfo("Phone:", student.phone);
    addInfo("Guardian:", student.guardian);

    doc.setFont("helvetica", "bold");
    doc.text("Address:", leftMargin, y);
    doc.setFont("helvetica", "normal");
    const addrLines = doc.splitTextToSize(student.address || 'N/A', 80);
    doc.text(addrLines, leftMargin + 35, y);
    y += (addrLines.length * 6) + 10;

    doc.setDrawColor(200); doc.setLineWidth(0.2);
    doc.line(leftMargin, y, pageWidth - leftMargin, y);
    y += 10;

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Fee Payment History (Recent)", leftMargin, y);
    y += 8;

    doc.setFillColor(230);
    doc.rect(leftMargin, y, pageWidth - (leftMargin * 2), 8, 'F');
    doc.setFontSize(10);
    doc.text("Month", leftMargin + 5, y + 5);
    doc.text("Amount", leftMargin + 50, y + 5);
    doc.text("Status", leftMargin + 100, y + 5);
    y += 12;

    doc.setFont("helvetica", "normal");
    let hasFees = false;
    Object.keys(fees).sort().reverse().slice(0, 12).forEach(month => {
        if (wasStudentActiveDuringMonth(student, month)) {
            const rec = fees[month]?.[student.id];
            if (rec?.status === 'paid' || isMonthDue(month)) {
                hasFees = true;
                const monthName = new Date(month + '-01').toLocaleString('default', { month: 'short', year: 'numeric' });
                doc.text(monthName, leftMargin + 5, y);

                if (rec?.status === 'paid') {
                    doc.text(`Rs. ${rec.amount}`, leftMargin + 50, y);
                    doc.setTextColor(0, 100, 0);

                    let payMode = rec.mode || 'Cash';
                    let txnText = rec.transactionId ? ` (Txn: ${rec.transactionId})` : '';

                    doc.setFontSize(8.5);
                    doc.text(`Paid on ${new Date(rec.date).toLocaleDateString('en-IN')} [${payMode}]${txnText}`, leftMargin + 100, y);
                    doc.setFontSize(10);
                } else {
                    doc.text(`Rs. ${student.fee_amount || DEFAULT_FEE}`, leftMargin + 50, y);
                    doc.setTextColor(200, 0, 0);
                    doc.text("Due", leftMargin + 100, y);
                }
                doc.setTextColor(0);
                y += 7;
            }
        }
    });
    if (!hasFees) doc.text("No recent records.", leftMargin + 5, y);
    y += 10;

    if (y > 205) { addPageFooter(doc, currentDate); doc.addPage(); y = 20; }

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text("Attendance & Class Notes", leftMargin, y);
    y += 6;

    const sortedDates = Object.keys(attendance).sort().reverse();
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalActivity = 0;

    sortedDates.forEach(date => {
        const entry = attendance[date]?.[student.id];
        if (entry !== undefined && entry !== null) {
            let isPresent = false;
            let isAbsent = false;
            let hasNote = false;

            if (typeof entry === 'object') {
                if (entry.status === 'present') isPresent = true;
                if (entry.status === 'absent') isAbsent = true;
                if (entry.note && entry.note.trim() !== '') hasNote = true;
            } else if (typeof entry === 'string') {
                if (entry === 'present') isPresent = true;
                if (entry === 'absent') isAbsent = true;
            }

            if (isPresent) totalPresent++;
            if (isAbsent) totalAbsent++;
            if (isPresent || hasNote) totalActivity++;
        }
    });

    const attBoxW = 56;
    const attBoxH = 15;
    const attGap = 6;
    const attSummaryBoxes = [
        { label: "TOTAL PRESENT", val: `${totalPresent}`, color: [16, 185, 129] },
        { label: "TOTAL ABSENT", val: `${totalAbsent}`, color: [220, 38, 38] },
        { label: "TOTAL ACTIVITY", val: `${totalActivity}`, color: [37, 99, 235] }
    ];

    attSummaryBoxes.forEach((box, i) => {
        const bx = leftMargin + (i * (attBoxW + attGap));
        doc.setFillColor(245, 247, 250);
        doc.setDrawColor(220, 220, 220);
        doc.rect(bx, y, attBoxW, attBoxH, 'FD');

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.setFont("helvetica", "bold");
        doc.text(box.label, bx + (attBoxW / 2), y + 5, { align: 'center' });

        doc.setFontSize(12);
        doc.setTextColor(box.color[0], box.color[1], box.color[2]);
        doc.text(box.val, bx + (attBoxW / 2), y + 12, { align: 'center' });
    });

    y += attBoxH + 6;

    doc.setFillColor(230);
    doc.rect(leftMargin, y, pageWidth - (leftMargin * 2), 8, 'F');
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text("Date & Time", leftMargin + 5, y + 5);
    doc.text("Status", leftMargin + 50, y + 5);
    doc.text("Topic / Note", leftMargin + 80, y + 5);
    y += 12;

    doc.setFont("helvetica", "normal");
    let hasAttendance = false;

    sortedDates.forEach(date => {
        const entry = attendance[date]?.[student.id];
        if (entry) {
            hasAttendance = true;
            const d = new Date(date);
            const dateStr = d.toLocaleDateString('en-IN');
            const dayName = d.toLocaleDateString('en-IN', { weekday: 'short' });

            const status = (typeof entry === 'object') ? entry.status : entry;
            const note = (typeof entry === 'object' && entry.note) ? entry.note : '';
            let timeStr = (typeof entry === 'object' && entry.time) ? formatTime12H(entry.time) : '';

            doc.setTextColor(0);
            const fullDateText = `${dateStr} ${dayName} ${timeStr}`;
            doc.text(fullDateText, leftMargin + 5, y);

            if (status === 'present') {
                doc.setTextColor(0, 128, 0);
                doc.text("Present", leftMargin + 50, y);
            } else if (status === 'absent') {
                doc.setTextColor(200, 0, 0);
                doc.text("Absent", leftMargin + 50, y);
            }

            doc.setTextColor(80);
            const noteText = note ? note : '-';
            const noteLines = doc.splitTextToSize(noteText, 95);
            doc.text(noteLines, leftMargin + 80, y);

            const rowHeight = Math.max(7, noteLines.length * 5);
            y += rowHeight;

            if (y > 270) {
                addPageFooter(doc, currentDate);
                doc.addPage();
                y = 20;
            }
        }
    });

    if (!hasAttendance) {
        doc.setTextColor(0);
        doc.text("No attendance records found.", leftMargin + 5, y);
        y += 10;
    } else {
        y += 10;
    }

    if (student.practice_log && student.practice_log.length > 0) {
        if (y > 230) { addPageFooter(doc, currentDate); doc.addPage(); y = 20; }

        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0);
        doc.text("Practice History Statistics", leftMargin, y);
        y += 8;

        let classesToReport = ['All'];
        let classList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : [];

        if (classList.length > 1) {
            classesToReport = ['All', ...classList];
        }

        classesToReport.forEach(subject => {
            if (y > 240) { addPageFooter(doc, currentDate); doc.addPage(); y = 20; }

            const stats = getPracticeStats(student, subject);
            const title = subject === 'All' ? (classList.length > 1 ? "Overall Practice (All Subjects)" : "Practice Stats") : `Subject: ${subject}`;

            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(0, 102, 204);
            doc.text(title, leftMargin, y);
            y += 6;

            const boxW = 55;
            const boxH = 15;
            const gap = 5;
            let startX = leftMargin;

            const statBoxes = [
                { label: "TODAY", val: formatPracticeTime(stats.today), color: [99, 102, 241] },
                { label: "THIS WEEK", val: formatPracticeTime(stats.week), color: [217, 119, 6] },
                { label: "THIS MONTH", val: formatPracticeTime(stats.month), color: [225, 29, 72] },
                { label: "THIS YEAR", val: formatPracticeTime(stats.year), color: [37, 99, 235] },
                { label: "LIFETIME", val: formatPracticeTime(stats.lifetime), color: [16, 185, 129] },
                { label: "DAILY AVG", val: formatPracticeTime(stats.avg), color: [219, 39, 119] }
            ];

            statBoxes.forEach((box, i) => {
                const row = Math.floor(i / 3);
                const col = i % 3;
                const bx = startX + (col * (boxW + gap));
                const by = y + (row * (boxH + gap));

                doc.setFillColor(245, 247, 250);
                doc.setDrawColor(220, 220, 220);
                doc.rect(bx, by, boxW, boxH, 'FD');

                doc.setFontSize(8);
                doc.setTextColor(100, 116, 139);
                doc.setFont("helvetica", "bold");
                doc.text(box.label, bx + (boxW / 2), by + 5, { align: 'center' });

                doc.setFontSize(12);
                doc.setTextColor(box.color[0], box.color[1], box.color[2]);
                doc.text(box.val, bx + (boxW / 2), by + 12, { align: 'center' });
            });

            y += (2 * boxH) + gap + 8;
        });

        doc.setDrawColor(200);
        doc.setLineWidth(0.5);
        doc.line(leftMargin, y, pageWidth - leftMargin, y);
        y += 8;

        if (y > 250) { addPageFooter(doc, currentDate); doc.addPage(); y = 20; }

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0);
        doc.text("Practice Log Details (Recent 20)", leftMargin, y);
        y += 8;

        doc.setFillColor(230);
        doc.rect(leftMargin, y, pageWidth - (leftMargin * 2), 8, 'F');
        doc.setFontSize(10);

        doc.text("Date & Time", leftMargin + 5, y + 5);
        doc.text("Subject", leftMargin + 45, y + 5);
        doc.text("Topic", leftMargin + 85, y + 5);
        doc.text("Duration", leftMargin + 150, y + 5);
        y += 12;

        doc.setFont("helvetica", "normal");

        const recentLogs = [...student.practice_log].sort((a, b) => b.id - a.id).slice(0, 20);

        recentLogs.forEach(log => {
            doc.setTextColor(0);
            const dateTimeText = `${log.date} ${log.time}`;
            doc.text(dateTimeText, leftMargin + 5, y);

            let displayInst = log.instrument || (student.class ? student.class.split(',')[0].trim() : 'Music');
            doc.setTextColor(0, 102, 204);
            const instLines = doc.splitTextToSize(displayInst, 35);
            doc.text(instLines, leftMargin + 45, y);

            doc.setTextColor(80);
            const topicText = log.topic || 'Regular Practice';
            const topicLines = doc.splitTextToSize(topicText, 60);
            doc.text(topicLines, leftMargin + 85, y);

            doc.setTextColor(0, 128, 0);
            doc.setFont("helvetica", "bold");
            doc.text(`${log.minutes} mins`, leftMargin + 150, y);
            doc.setFont("helvetica", "normal");

            const rowHeight = Math.max(7, Math.max(topicLines.length, instLines.length) * 5);
            y += rowHeight;

            if (y > 270) { addPageFooter(doc, currentDate); doc.addPage(); y = 20; }
        });
    }

    addPageFooter(doc, currentDate);
    doc.save(`${student.name}_Profile.pdf`);
};

// ==========================================
// 🟢 SYSTEM 2: MOBILE SCREEN PDF (CONTINUOUS + WATERMARK)
// ==========================================
window.generateStudentProfileMobilePDF = async function(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    Swal.fire({
        title: 'Generating Mobile PDF...',
        text: 'Please wait...',
        allowOutsideClick: false,
        didOpen: () => {
            const c = Swal.getContainer();
            if (c) c.style.zIndex = '9999999';
            Swal.showLoading();
        }
    });

    const esc = (str) => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const currentDate = new Date().toLocaleDateString('en-IN');
    const feeTypeLabel = student.fee_type === 'per_class' ? '/ Class' : '/ Month';
    const joinDateStr = student.joining_date ? new Date(student.joining_date).toLocaleDateString('en-IN') : 'N/A';
    const phoneDisplay = (student.phone && student.altPhone)
        ? `${student.phone}, ${student.altPhone}`
        : (student.phone || student.altPhone || 'N/A');

    // 🟢 Status / Inactive details
    let statusRowHtml = '';
    if (student.status && student.status.history && student.status.history.length > 0) {
        const sortedHistory = [...student.status.history].sort((a, b) => new Date(b.date) - new Date(a.date));
        if (sortedHistory[0].status === 'Inactive') {
            const inactiveDate = new Date(sortedHistory[0].date);
            const today = new Date();
            let yr = today.getFullYear() - inactiveDate.getFullYear();
            let mn = today.getMonth() - inactiveDate.getMonth();
            let d = today.getDate() - inactiveDate.getDate();
            if (d < 0) { mn--; const lm = new Date(today.getFullYear(), today.getMonth(), 0); d += lm.getDate(); }
            if (mn < 0) { yr--; mn += 12; }
            let dur = [];
            if (yr > 0) dur.push(yr + ' Yrs');
            if (mn > 0) dur.push(mn + ' Mths');
            if (d > 0) dur.push(d + ' Days');
            if (dur.length === 0) dur.push('Today');
            statusRowHtml = `
                <div style="display:flex; padding:4px 0; font-size:13.5px; color:#dc2626; font-weight:700;">
                    <span style="width:105px; flex-shrink:0;">Status:</span>
                    <span style="flex:1;">Inactive From ${inactiveDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })} (${dur.join(', ')})</span>
                </div>`;
        } else if (sortedHistory[0].status === 'Active' && sortedHistory.length > 1 && sortedHistory[1].status === 'Inactive') {
            const reactivatedDate = new Date(sortedHistory[0].date);
            const inactiveDate = new Date(sortedHistory[1].date);
            let yr = reactivatedDate.getFullYear() - inactiveDate.getFullYear();
            let mn = reactivatedDate.getMonth() - inactiveDate.getMonth();
            let d = reactivatedDate.getDate() - inactiveDate.getDate();
            if (d < 0) { mn--; const lm = new Date(reactivatedDate.getFullYear(), reactivatedDate.getMonth(), 0); d += lm.getDate(); }
            if (mn < 0) { yr--; mn += 12; }
            let dur = [];
            if (yr > 0) dur.push(yr + ' Yrs');
            if (mn > 0) dur.push(mn + ' Mths');
            if (d > 0) dur.push(d + ' Days');
            if (dur.length === 0) dur.push('0 Days');
            const startStr = inactiveDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
            const endStr = reactivatedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
            statusRowHtml = `
                <div style="display:flex; padding:4px 0; font-size:13.5px; color:#b45309; font-weight:700;">
                    <span style="width:105px; flex-shrink:0;">Past Inactive:</span>
                    <span style="flex:1;">${startStr} to ${endStr} (${dur.join(', ')})</span>
                </div>`;
        }
    }

    // 🟢 Fee History (Recent 12)
    let feeRowsHtml = '';
    Object.keys(fees).sort().reverse().slice(0, 12).forEach(month => {
        if (wasStudentActiveDuringMonth(student, month)) {
            const rec = fees[month]?.[student.id];
            if (rec?.status === 'paid' || isMonthDue(month)) {
                const monthName = new Date(month + '-01').toLocaleString('default', { month: 'short', year: 'numeric' });
                if (rec?.status === 'paid') {
                    const payMode = rec.mode || 'Cash';
                    const txnText = rec.transactionId ? `<div style="font-size:11px; color:#4f46e5;">Txn: ${esc(rec.transactionId)}</div>` : '';
                    feeRowsHtml += `
                        <tr style="border-bottom:1px solid #e2e8f0;">
                            <td style="padding:7px 8px; font-weight:700; color:#1e293b;">${esc(monthName)}</td>
                            <td style="padding:7px 8px; font-weight:700; color:#000;">₹${esc(rec.amount)}</td>
                            <td style="padding:7px 8px; color:#15803d; font-weight:600; font-size:12px;">
                                Paid (${new Date(rec.date).toLocaleDateString('en-IN')}) [${esc(payMode)}]
                                ${txnText}
                            </td>
                        </tr>`;
                } else {
                    feeRowsHtml += `
                        <tr style="border-bottom:1px solid #e2e8f0;">
                            <td style="padding:7px 8px; font-weight:700; color:#1e293b;">${esc(monthName)}</td>
                            <td style="padding:7px 8px; font-weight:700; color:#000;">₹${esc(student.fee_amount || DEFAULT_FEE)}</td>
                            <td style="padding:7px 8px; color:#dc2626; font-weight:800; font-size:12px;">Due</td>
                        </tr>`;
                }
            }
        }
    });
    if (!feeRowsHtml) {
        feeRowsHtml = `<tr><td colspan="3" style="padding:10px; text-align:center; color:#64748b; font-size:12.5px;">No recent records.</td></tr>`;
    }

    // 🟢 Attendance Summary & Rows
    const sortedDates = Object.keys(attendance).sort().reverse();
    let totalPresent = 0, totalAbsent = 0, totalActivity = 0;
    let attRowsHtml = '';

    sortedDates.forEach(date => {
        const entry = attendance[date]?.[student.id];
        if (entry !== undefined && entry !== null) {
            let isPresent = false, isAbsent = false, hasNote = false;
            if (typeof entry === 'object') {
                if (entry.status === 'present') isPresent = true;
                if (entry.status === 'absent') isAbsent = true;
                if (entry.note && entry.note.trim() !== '') hasNote = true;
            } else if (typeof entry === 'string') {
                if (entry === 'present') isPresent = true;
                if (entry === 'absent') isAbsent = true;
            }
            if (isPresent) totalPresent++;
            if (isAbsent) totalAbsent++;
            if (isPresent || hasNote) totalActivity++;

            const d = new Date(date);
            const dateStr = d.toLocaleDateString('en-IN');
            const dayName = d.toLocaleDateString('en-IN', { weekday: 'short' });
            const status = (typeof entry === 'object') ? entry.status : entry;
            const note = (typeof entry === 'object' && entry.note) ? entry.note : '';
            const timeStr = (typeof entry === 'object' && entry.time) ? formatTime12H(entry.time) : '';

            let statusHtml = `<span style="color:#64748b;">-</span>`;
            if (status === 'present') statusHtml = `<span style="color:#15803d; font-weight:800;">Present</span>`;
            else if (status === 'absent') statusHtml = `<span style="color:#dc2626; font-weight:800;">Absent</span>`;

            attRowsHtml += `
                <tr style="border-bottom:1px solid #e2e8f0;">
                    <td style="padding:6px 8px; font-size:12px; color:#1e293b; white-space:nowrap; vertical-align:top;">
                        <b>${esc(dateStr)}</b> (${esc(dayName)})${timeStr ? `<br><span style="font-size:10.5px; color:#64748b;">${esc(timeStr)}</span>` : ''}
                    </td>
                    <td style="padding:6px 8px; font-size:12px; vertical-align:top;">${statusHtml}</td>
                    <td style="padding:6px 8px; font-size:12px; color:#334155; word-break:break-word; vertical-align:top;">${note ? esc(note) : '-'}</td>
                </tr>`;
        }
    });
    if (!attRowsHtml) {
        attRowsHtml = `<tr><td colspan="3" style="padding:10px; text-align:center; color:#64748b; font-size:12.5px;">No attendance records found.</td></tr>`;
    }

    // 🟢 Practice Statistics & Logs (Recent 20)
    let practiceSectionHtml = '';
    if (student.practice_log && student.practice_log.length > 0) {
        let classesToReport = ['All'];
        let classList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : [];
        if (classList.length > 1) classesToReport = ['All', ...classList];

        let statsBlocksHtml = '';
        classesToReport.forEach(subject => {
            const stats = getPracticeStats(student, subject);
            const title = subject === 'All'
                ? (classList.length > 1 ? "Overall Practice (All Subjects)" : "Practice Stats")
                : `Subject: ${subject}`;
            const boxes = [
                { label: "TODAY", val: formatPracticeTime(stats.today), color: "#6366f1" },
                { label: "THIS WEEK", val: formatPracticeTime(stats.week), color: "#d97706" },
                { label: "THIS MONTH", val: formatPracticeTime(stats.month), color: "#e11d48" },
                { label: "THIS YEAR", val: formatPracticeTime(stats.year), color: "#2563eb" },
                { label: "LIFETIME", val: formatPracticeTime(stats.lifetime), color: "#10b981" },
                { label: "DAILY AVG", val: formatPracticeTime(stats.avg), color: "#db2777" }
            ];
            statsBlocksHtml += `
                <div style="margin-bottom:10px;">
                    <div style="font-size:13px; font-weight:800; color:#0369a1; margin-bottom:6px;">${esc(title)}</div>
                    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:7px;">
                        ${boxes.map(b => `
                            <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:8px 4px; text-align:center;">
                                <div style="font-size:9.5px; font-weight:800; color:#64748b;">${b.label}</div>
                                <div style="font-size:14.5px; font-weight:900; color:${b.color}; margin-top:2px;">${esc(b.val)}</div>
                            </div>`).join('')}
                    </div>
                </div>`;
        });

        const recentLogs = [...student.practice_log].sort((a, b) => b.id - a.id).slice(0, 20);
        const pracRowsHtml = recentLogs.map(log => {
            const displayInst = log.instrument || (student.class ? student.class.split(',')[0].trim() : 'Music');
            return `
                <tr style="border-bottom:1px solid #e2e8f0;">
                    <td style="padding:6px 6px; font-size:11.5px; color:#1e293b; vertical-align:top;">${esc(log.date)}<br><span style="font-size:10px; color:#64748b;">${esc(log.time)}</span></td>
                    <td style="padding:6px 6px; font-size:11.5px; color:#0369a1; font-weight:700; vertical-align:top;">${esc(displayInst)}</td>
                    <td style="padding:6px 6px; font-size:11.5px; color:#334155; word-break:break-word; vertical-align:top;">${esc(log.topic || 'Regular Practice')}</td>
                    <td style="padding:6px 6px; font-size:11.5px; color:#15803d; font-weight:800; white-space:nowrap; text-align:right; vertical-align:top;">${esc(log.minutes)} mins</td>
                </tr>`;
        }).join('');

        practiceSectionHtml = `
            <div style="position:relative; z-index:2; margin-top:16px;">
                <div style="font-size:15px; font-weight:800; color:#4a148c; border-bottom:2px solid #cbd5e1; padding-bottom:4px; margin-bottom:10px;">
                    Practice History Statistics
                </div>
                ${statsBlocksHtml}
                <div style="font-size:13.5px; font-weight:800; color:#1e293b; margin:12px 0 6px 0;">Practice Log Details (Recent 20)</div>
                <table style="width:100%; border-collapse:collapse; border:1px solid #cbd5e1; background:#ffffff;">
                    <thead>
                        <tr style="background:#e2e8f0; color:#0f172a; font-size:11.5px; text-align:left;">
                            <th style="padding:6px;">Date &amp; Time</th>
                            <th style="padding:6px;">Subject</th>
                            <th style="padding:6px;">Topic</th>
                            <th style="padding:6px; text-align:right;">Duration</th>
                        </tr>
                    </thead>
                    <tbody>${pracRowsHtml}</tbody>
                </table>
            </div>`;
    }

    // 🟢 টেমপ্লেট তৈরি (সরাসরি ইনলাইন স্টাইল — style.css ঝামেলা করবে না)
    const oldTemp = document.getElementById('studentProfileMobileTemplate');
    if (oldTemp) oldTemp.remove();

    const wrapper = document.createElement('div');
    wrapper.id = 'studentProfileMobileTemplate';
    wrapper.style.cssText = "position:fixed; left:-10000px; top:0; width:600px; height:auto; background:#ffffff; color:#111111; font-family:'Hind Siliguri', sans-serif; padding:24px 24px 26px 24px; box-sizing:border-box; overflow:visible; pointer-events:none;";

    wrapper.innerHTML = `
        <div id="spMobileWatermarkLayer" style="position:absolute; top:0; left:0; right:0; bottom:0; pointer-events:none; z-index:5; overflow:hidden;"></div>

        <!-- Header -->
        <div style="position:relative; z-index:2; text-align:center; padding-bottom:10px; border-bottom:2.5px solid #4a148c;">
            ${instituteLogo ? `<img src="${instituteLogo}" style="width:68px; height:68px; border-radius:50%; object-fit:cover; margin:0 auto 6px auto; display:block; border:2px solid #e2e8f0;">` : ''}
            <h1 style="margin:0; font-size:21px; line-height:1.25; font-weight:800; color:#4a148c; text-transform:uppercase;">${esc(INSTITUTE_NAME)}</h1>
            <div style="margin-top:5px; font-size:13.5px; font-weight:800; color:#475569; letter-spacing:0.8px;">STUDENT PROFILE REPORT</div>
        </div>

        <!-- Profile Box -->
        <div style="position:relative; z-index:2; display:flex; justify-content:space-between; align-items:flex-start; gap:14px; border:1.5px solid #cbd5e1; border-radius:12px; padding:12px 14px; margin-top:14px; background:#ffffff;">
            <div style="flex:1; min-width:0;">
                <div style="display:flex; padding:3.5px 0; font-size:14px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Name:</span><span style="flex:1; font-weight:800; color:#000; border-bottom:1px dotted #94a3b8; word-break:break-word;">${esc(student.name)}</span></div>
                <div style="display:flex; padding:3.5px 0; font-size:14px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Gender:</span><span style="flex:1; font-weight:700; color:#000; border-bottom:1px dotted #94a3b8;">${esc(student.gender || 'Not Set')}</span></div>
                <div style="display:flex; padding:3.5px 0; font-size:14px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">ID No:</span><span style="flex:1; font-weight:700; color:#000; border-bottom:1px dotted #94a3b8;">${esc(student.serial_no)}</span></div>
                <div style="display:flex; padding:3.5px 0; font-size:14px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Class:</span><span style="flex:1; font-weight:700; color:#000; border-bottom:1px dotted #94a3b8; word-break:break-word;">${esc(student.class || 'N/A')}</span></div>
                <div style="display:flex; padding:3.5px 0; font-size:14px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Fees:</span><span style="flex:1; font-weight:700; color:#000; border-bottom:1px dotted #94a3b8;">Rs. ${esc(student.fee_amount || DEFAULT_FEE)} ${esc(feeTypeLabel)}</span></div>
                <div style="display:flex; padding:3.5px 0; font-size:14px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Joined:</span><span style="flex:1; font-weight:700; color:#000; border-bottom:1px dotted #94a3b8;">${esc(joinDateStr)}</span></div>
                ${statusRowHtml}
            </div>
            <div style="flex-shrink:0;">
                ${student.photo
                    ? `<img src="${student.photo}" style="width:94px; height:106px; object-fit:cover; border:2.5px solid #000000; display:block; background:#f8fafc;">`
                    : `<div style="width:94px; height:106px; border:2px solid #94a3b8; background:#f1f5f9; display:flex; align-items:center; justify-content:center; font-size:11px; color:#64748b; font-weight:700;">No Photo</div>`}
            </div>
        </div>

        <!-- Contact Info -->
        <div style="position:relative; z-index:2; margin-top:14px; border:1px solid #cbd5e1; border-radius:10px; padding:10px 14px; background:#f8fafc;">
            <div style="font-size:14.5px; font-weight:800; color:#4a148c; margin-bottom:6px;">Contact Info</div>
            <div style="display:flex; padding:2.5px 0; font-size:13.5px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Phone:</span><span style="flex:1; font-weight:600; color:#000;">${esc(phoneDisplay)}</span></div>
            <div style="display:flex; padding:2.5px 0; font-size:13.5px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Guardian:</span><span style="flex:1; font-weight:600; color:#000;">${esc(student.guardian || 'N/A')}</span></div>
            <div style="display:flex; padding:2.5px 0; font-size:13.5px;"><span style="width:105px; flex-shrink:0; font-weight:700; color:#334155;">Address:</span><span style="flex:1; font-weight:600; color:#000; word-break:break-word;">${esc(student.address || 'N/A')}</span></div>
        </div>

        <!-- Fee Payment History -->
        <div style="position:relative; z-index:2; margin-top:16px;">
            <div style="font-size:15px; font-weight:800; color:#4a148c; border-bottom:2px solid #cbd5e1; padding-bottom:4px; margin-bottom:8px;">
                Fee Payment History (Recent)
            </div>
            <table style="width:100%; border-collapse:collapse; border:1px solid #cbd5e1; background:#ffffff; font-size:12.5px;">
                <thead>
                    <tr style="background:#e2e8f0; color:#0f172a; text-align:left;">
                        <th style="padding:7px 8px;">Month</th>
                        <th style="padding:7px 8px;">Amount</th>
                        <th style="padding:7px 8px;">Status</th>
                    </tr>
                </thead>
                <tbody>${feeRowsHtml}</tbody>
            </table>
        </div>

        <!-- Attendance & Class Notes -->
        <div style="position:relative; z-index:2; margin-top:16px;">
            <div style="font-size:15px; font-weight:800; color:#4a148c; border-bottom:2px solid #cbd5e1; padding-bottom:4px; margin-bottom:8px;">
                Attendance &amp; Class Notes
            </div>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:10px;">
                <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:8px 4px; text-align:center;">
                    <div style="font-size:9.5px; font-weight:800; color:#64748b;">TOTAL PRESENT</div>
                    <div style="font-size:17px; font-weight:900; color:#10b981;">${totalPresent}</div>
                </div>
                <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:8px 4px; text-align:center;">
                    <div style="font-size:9.5px; font-weight:800; color:#64748b;">TOTAL ABSENT</div>
                    <div style="font-size:17px; font-weight:900; color:#dc2626;">${totalAbsent}</div>
                </div>
                <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:8px 4px; text-align:center;">
                    <div style="font-size:9.5px; font-weight:800; color:#64748b;">TOTAL ACTIVITY</div>
                    <div style="font-size:17px; font-weight:900; color:#2563eb;">${totalActivity}</div>
                </div>
            </div>
            <table style="width:100%; border-collapse:collapse; border:1px solid #cbd5e1; background:#ffffff;">
                <thead>
                    <tr style="background:#e2e8f0; color:#0f172a; font-size:12px; text-align:left;">
                        <th style="padding:7px 8px;">Date &amp; Time</th>
                        <th style="padding:7px 8px;">Status</th>
                        <th style="padding:7px 8px;">Topic / Note</th>
                    </tr>
                </thead>
                <tbody>${attRowsHtml}</tbody>
            </table>
        </div>

        ${practiceSectionHtml}

        <!-- Footer -->
        <div style="position:relative; z-index:2; display:flex; justify-content:space-between; align-items:flex-end; margin-top:26px; padding-top:12px; border-top:1.5px solid #cbd5e1;">
            <div style="font-size:12.5px; font-weight:700; color:#334155;">
                Generated Date: ${esc(currentDate)}
            </div>
            <div style="text-align:center;">
                ${authorizedSignature ? `<img src="${authorizedSignature}" style="max-height:52px; max-width:140px; object-fit:contain; display:block; margin:0 auto 2px auto;">` : `<div style="height:40px;"></div>`}
                <div style="border-top:1.5px solid #222; padding-top:3px; font-size:12.5px; font-weight:800; color:#000;">Authorized Signature</div>
                <div style="font-size:11.5px; font-style:italic; color:#334155;">(${esc(MY_NAME)})</div>
            </div>
        </div>
    `;

    document.body.appendChild(wrapper);

    setTimeout(async () => {
        try {
            if (document.fonts && document.fonts.ready) {
                await document.fonts.ready;
            }
        } catch (e) {}

        try {
            const captureWidth = 600;
            const captureHeight = Math.max(wrapper.scrollHeight, wrapper.offsetHeight);

            // 🟢 পেজের উচ্চতা অনুযায়ী লোগো ওয়াটারমার্ক বসানো (বড় পেজ হলে প্রতি ~900px পরপর হালকা লোগো)
            const wmLayer = wrapper.querySelector('#spMobileWatermarkLayer');
            if (wmLayer && instituteLogo) {
                if (captureHeight <= 1200) {
                    wmLayer.innerHTML = `<img src="${instituteLogo}" style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:300px; height:300px; object-fit:contain; opacity:0.07;">`;
                } else {
                    let wmHtml = '';
                    for (let posY = 480; posY < captureHeight - 150; posY += 920) {
                        wmHtml += `<img src="${instituteLogo}" style="position:absolute; top:${posY}px; left:50%; transform:translate(-50%,-50%); width:290px; height:290px; object-fit:contain; opacity:0.07;">`;
                    }
                    wmLayer.innerHTML = wmHtml;
                }
            }

            // 🟢 খুব বড় লিস্টেও যাতে মোবাইলের মেমোরি ক্র্যাশ না করে তাই নিরাপদ scale
            const safeScale = captureHeight > 6500 ? 1 : (captureHeight > 3800 ? 1.25 : 1.5);

            const canvas = await html2canvas(wrapper, {
                scale: safeScale,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff',
                width: captureWidth,
                height: captureHeight,
                windowWidth: 650,
                windowHeight: captureHeight + 40,
                x: 0,
                y: 0,
                scrollX: 0,
                scrollY: 0,
                onclone: (clonedDoc) => {
                    const clonedEl = clonedDoc.getElementById('studentProfileMobileTemplate');
                    if (clonedEl) {
                        clonedDoc.body.style.margin = '0';
                        clonedDoc.body.style.padding = '0';
                        clonedDoc.body.innerHTML = '';
                        clonedEl.style.position = 'relative';
                        clonedEl.style.left = '0';
                        clonedEl.style.top = '0';
                        clonedEl.style.margin = '0';
                        clonedEl.style.width = captureWidth + 'px';
                        clonedEl.style.height = 'auto';
                        clonedDoc.body.appendChild(clonedEl);
                    }
                }
            });

            wrapper.remove();

            const imgData = canvas.toDataURL('image/jpeg', 0.88);
            const { jsPDF } = window.jspdf;
            const pdfWidth = 140;
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

            const pdf = new jsPDF({
                orientation: 'p',
                unit: 'mm',
                format: [pdfWidth, pdfHeight]
            });
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

            const fileName = `${(student.name || 'Student').replace(/\s+/g, '_')}_Profile_Mobile.pdf`;
            window.tempProfileMobilePdf = pdf;
            const pdfBlob = pdf.output('blob');
            window.tempProfileMobileFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
            window.tempProfileMobileFileName = fileName;

            Swal.close();

            Swal.fire({
                title: 'Mobile Profile PDF Ready!',
                html: `
                    <div style="display:flex; flex-direction:column; gap:10px; margin-top:10px;">
                        <button onclick="window.shareProfileMobilePdf()" style="width:100%; padding:12px; border:none; border-radius:10px; background:#25D366; color:#fff; font-size:14px; font-weight:700; cursor:pointer;">
                            <i class="fab fa-whatsapp"></i> Share PDF
                        </button>
                        <button onclick="window.downloadProfileMobilePdf()" style="width:100%; padding:12px; border:none; border-radius:10px; background:var(--primary); color:#fff; font-size:14px; font-weight:700; cursor:pointer;">
                            <i class="fas fa-download"></i> Download PDF
                        </button>
                    </div>
                `,
                icon: 'success',
                showConfirmButton: true,
                confirmButtonText: 'Close',
                confirmButtonColor: '#ef4444',
                didOpen: () => {
                    const c = Swal.getContainer();
                    if (c) c.style.zIndex = '9999999';
                }
            });
        } catch (err) {
            wrapper.remove();
            console.error(err);
            Swal.fire({
                title: 'Error',
                text: 'Failed to generate Mobile PDF.',
                icon: 'error',
                didOpen: () => {
                    const c = Swal.getContainer();
                    if (c) c.style.zIndex = '9999999';
                }
            });
        }
    }, 250);
};

window.shareProfileMobilePdf = async function() {
    const file = window.tempProfileMobileFile;
    const pdf = window.tempProfileMobilePdf;
    const fileName = window.tempProfileMobileFileName || 'Student_Profile_Mobile.pdf';
    if (navigator.canShare && navigator.share && file && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({ files: [file], title: 'Student Profile Report' });
        } catch (err) {
            if (err.name !== 'AbortError' && pdf) pdf.save(fileName);
        }
    } else if (pdf) {
        pdf.save(fileName);
    }
};

window.downloadProfileMobilePdf = function() {
    if (window.tempProfileMobilePdf) {
        window.tempProfileMobilePdf.save(window.tempProfileMobileFileName || 'Student_Profile_Mobile.pdf');
    }
};

function calculateMonthStats(monthStr) { let income = 0; let studentCount = 0; if(fees[monthStr]) { Object.values(fees[monthStr]).forEach(record => { if(record.status === 'paid') income += record.amount; }); } students.forEach(student => { if(wasStudentActiveDuringMonth(student, monthStr)) { studentCount++; } }); return { income, studentCount }; }

function updateYearlyChart() { 
    const year1 = parseInt(document.getElementById('analyticsYear').value); 
    const year2 = parseInt(document.getElementById('compareYear').value); 
    if(!year1) return; 

    const currentYear = new Date().getFullYear();
    const currentMonthNum = new Date().getMonth() + 1;

    const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; 
    const inc1 = []; const stu1 = []; 
    let sumInc1 = 0; let sumStu1 = 0; let countMonths1 = 0;
    
    for(let i=1; i<=12; i++) { 
        const m = `${year1}-${i.toString().padStart(2, '0')}`; 
        const s = calculateMonthStats(m); 
        
        inc1.push(s.income); 
        stu1.push(s.studentCount); 
        
        if (year1 < currentYear || (year1 === currentYear && i <= currentMonthNum)) {
            sumInc1 += s.income; 
            sumStu1 += s.studentCount; 
            countMonths1++;
        }
    } 
    
    countMonths1 = countMonths1 === 0 ? 1 : countMonths1;
    
    const avgInc1 = sumInc1 / countMonths1; 
    const avgStu1 = sumStu1 / countMonths1; 
    
    const statsDiv = document.getElementById('yearlyAverages'); 
    let statsHtml = `
        <div><h4>Monthly Avg Income (${year1})</h4><p class="summary-collected">₹${avgInc1.toFixed(0)}</p></div>
        <div><h4>Monthly Avg Students (${year1})</h4><p class="summary-total" style="color:var(--text-main);">${Math.round(avgStu1)}</p></div>
    `; 
    
    const datasets = [ 
        { label: `Income ${year1}`, data: inc1, backgroundColor: 'rgba(16, 185, 129, 0.6)', borderColor: '#10b981', borderWidth: 1, type: 'bar', yAxisID: 'y' }, 
        { label: `Students ${year1}`, data: stu1, borderColor: '#3b82f6', borderWidth: 2, type: 'line', tension: 0.3, yAxisID: 'y1' } 
    ]; 
    
    if (year2) { 
        const inc2 = []; const stu2 = []; 
        let sumInc2 = 0; let sumStu2 = 0; let countMonths2 = 0;
        
        for(let i=1; i<=12; i++) { 
            const m = `${year2}-${i.toString().padStart(2, '0')}`; 
            const s = calculateMonthStats(m); 
            inc2.push(s.income); 
            stu2.push(s.studentCount); 
            
            if (year2 < currentYear || (year2 === currentYear && i <= currentMonthNum)) {
                sumInc2 += s.income; 
                sumStu2 += s.studentCount; 
                countMonths2++;
            }
        } 
        
        countMonths2 = countMonths2 === 0 ? 1 : countMonths2;
        const avgInc2 = sumInc2 / countMonths2; 
        const avgStu2 = sumStu2 / countMonths2; 
        
        statsHtml += `
            <div><h4>Monthly Avg Income (${year2})</h4><p class="summary-collected">₹${avgInc2.toFixed(0)}</p></div>
            <div><h4>Monthly Avg Students (${year2})</h4><p class="summary-total" style="color:var(--text-main);">${Math.round(avgStu2)}</p></div>
        `; 
        
        datasets.push({ label: `Income ${year2}`, data: inc2, backgroundColor: 'rgba(239, 68, 68, 0.6)', borderColor: '#ef4444', borderWidth: 1, type: 'bar', yAxisID: 'y' }); 
        datasets.push({ label: `Students ${year2}`, data: stu2, borderColor: '#f97316', borderWidth: 2, type: 'line', tension: 0.3, pointRadius: 3, yAxisID: 'y1' }); 
    } 
    
    statsDiv.innerHTML = statsHtml; 
    statsDiv.style.display = 'flex'; 
    
    const ctx = document.getElementById('yearlyChart').getContext('2d'); 
    if(analyticsChartInstance) analyticsChartInstance.destroy(); 
    analyticsChartInstance = new Chart(ctx, { 
        type: 'bar', 
        data: { labels: labels, datasets: datasets }, 
        options: { 
            responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, 
            plugins: { 
                legend: { position: 'bottom', labels: { color: getComputedStyle(document.body).getPropertyValue('--text-main') } }, 
                title: { display: true, text: year2 ? `${year1} vs ${year2}` : `Overview ${year1}`, color: getComputedStyle(document.body).getPropertyValue('--text-main') } 
            }, 
            scales: { 
                y: { beginAtZero: true, position: 'left', title: {display:true, text:'Income (₹)', color: getComputedStyle(document.body).getPropertyValue('--text-muted')}, ticks: { color: getComputedStyle(document.body).getPropertyValue('--text-muted') } }, 
                y1: { beginAtZero: true, position: 'right', grid: {drawOnChartArea: false}, title: {display:true, text:'Students', color: getComputedStyle(document.body).getPropertyValue('--text-muted')}, ticks: { color: getComputedStyle(document.body).getPropertyValue('--text-muted') } }, 
                x: { ticks: { color: getComputedStyle(document.body).getPropertyValue('--text-muted') } } 
            } 
        } 
    }); 
}

function comparePeriods() { const m1 = document.getElementById('compMonth1').value; const m2 = document.getElementById('compMonth2').value; if(!m1 || !m2) { return; } const s1 = calculateMonthStats(m1); const s2 = calculateMonthStats(m2); document.getElementById('compIncome1').textContent = `₹${s1.income}`; document.getElementById('compIncome2').textContent = `₹${s2.income}`; document.getElementById('compStudent1').textContent = s1.studentCount; document.getElementById('compStudent2').textContent = s2.studentCount; const incDiff = s2.income - s1.income; const stuDiff = s2.studentCount - s1.studentCount; const incDiffEl = document.getElementById('compIncomeDiff'); incDiffEl.innerHTML = incDiff > 0 ? `<i class="fas fa-arrow-up"></i> ₹${incDiff}` : (incDiff < 0 ? `<i class="fas fa-arrow-down"></i> ₹${Math.abs(incDiff)}` : '-'); incDiffEl.className = 'comp-diff ' + (incDiff >= 0 ? 'diff-up' : 'diff-down'); const stuDiffEl = document.getElementById('compStudentDiff'); stuDiffEl.innerHTML = stuDiff > 0 ? `<i class="fas fa-arrow-up"></i> ${stuDiff}` : (stuDiff < 0 ? `<i class="fas fa-arrow-down"></i> ${Math.abs(stuDiff)}` : '-'); stuDiffEl.className = 'comp-diff ' + (stuDiff >= 0 ? 'diff-up' : 'diff-down'); document.getElementById('comparisonResults').style.display = 'block'; }

function toggleReportInputs() {
    const type = document.getElementById('reportType').value;
    if(type === 'monthly') {
        document.getElementById('reportMonth-group').style.display = 'block';
        document.getElementById('reportYear-group').style.display = 'none';
    } else {
        document.getElementById('reportMonth-group').style.display = 'none';
        document.getElementById('reportYear-group').style.display = 'block';
    }
}



function searchTable(inputId, tableId) {
    const input = document.getElementById(inputId);
    const table = document.getElementById(tableId);
    if (!input || !table) return;

    const filter = input.value.trim().toUpperCase();
    const filterLower = filter.toLowerCase();
    const tr = table.getElementsByTagName("tr");

    for (let i = 1; i < tr.length; i++) {
        const rowText = (tr[i].textContent || tr[i].innerText).toUpperCase();
        const genderEl = tr[i].hasAttribute('data-gender') ? tr[i] : tr[i].querySelector('[data-gender]');
        const rowGender = genderEl ? (genderEl.getAttribute('data-gender') || '').trim().toLowerCase() : '';

        let isMatch = false;
        if (!filter) {
            isMatch = true;
        } else if (genderEl && (filterLower === 'male' || filterLower === 'female' || filterLower === 'other')) {
            // পুরো Male / Female / Other লিখলে Exact Match দেখাবে
            isMatch = (rowGender === filterLower);
        } else if (genderEl && filterLower.length >= 2 && rowGender && rowGender.startsWith(filterLower)) {
            // Mal, Fem, Oth এভাবে অর্ধেক লিখলেও সাথে সাথে দেখাবে
            isMatch = true;
        } else {
            isMatch = (rowText.indexOf(filter) > -1);
        }

        tr[i].style.display = isMatch ? "" : "none";
    }
}

function switchStudentView(view) {
    currentStudentView = view;
    const activeBtn = document.getElementById('btnShowActive');
    const inactiveBtn = document.getElementById('btnShowInactive');
    const activeDiv = document.getElementById('activeStudentsContainer');
    const inactiveDiv = document.getElementById('inactiveStudentsContainer');

    if (view === 'active') {
        activeBtn.style.background = 'var(--primary)';
        activeBtn.style.color = 'white';
        inactiveBtn.style.background = 'transparent';
        inactiveBtn.style.color = 'var(--text-muted)';
        activeDiv.style.display = 'block';
        inactiveDiv.style.display = 'none';
    } else {
        activeBtn.style.background = 'transparent';
        activeBtn.style.color = 'var(--text-muted)';
        inactiveBtn.style.background = 'var(--secondary)';
        inactiveBtn.style.color = 'white';
        activeDiv.style.display = 'none';
        inactiveDiv.style.display = 'block';
    }
}
let studentDisplayLimit = 20; // একবারে ২০ জন দেখাবে

function loadStudentsList(showAll = false) { 
    const activeList = document.getElementById('activeStudentsList');
    const inactiveList = document.getElementById('inactiveStudentsList');
    
    // 🟢 নতুন: স্ট্রিং ভেরিয়েবল তৈরি করা হলো, যেখানে আমরা পুরো HTML জমিয়ে রাখব
    let activeHtml = ''; 
    let inactiveHtml = ''; 
    
    let activeCount = 0;
    let inactiveCount = 0;

    students.forEach(student => { 
        const isActive = isStudentCurrentlyActive(student);
        
        if (!showAll) {
            if (isActive && activeCount >= studentDisplayLimit) return;
            if (!isActive && inactiveCount >= studentDisplayLimit) return;
        }

        const statusBtnText = isActive ? 'Deactivate' : 'Activate'; 
        const hasGlobalDue = checkGlobalDues(student.id); 
        
        let rowClass = '';
        if (!isActive) rowClass = 'inactive-student';
        if (isActive && hasGlobalDue) rowClass += ' has-dues-alert'; 
        
        let timeDisplay = ''; 
        if(student.class_time) { 
            const [h, m] = student.class_time.split(':'); 
            const ampm = h >= 12 ? 'PM' : 'AM'; 
            const h12 = h % 12 || 12; 
            timeDisplay = `${h12}:${m} ${ampm}`; 
        } 
        const dayTimeStr = (student.class_day || student.class_time) ? `<br><span class="student-time-sub">${student.class_day || ''} ${timeDisplay}</span>` : ''; 
        
        // 🟢 নতুন: সরাসরি DOM এ append না করে String-এ row তৈরি করা হচ্ছে
        const rowString = `
            <tr class="${rowClass}" data-gender="${(student.gender || '').toLowerCase()}">
                <td>${getStudentHtml(student)}</td>
                <td>${student.class || 'N/A'}${dayTimeStr}</td>
                <td>₹${student.fee_amount || DEFAULT_FEE}</td>
                <td style="min-width: 160px;">${getAllContactButtons(student)}</td>
                <td>${isActive ? 'Active' : 'Inactive'}</td>
                <td class="action-buttons">
                    <button class="${isActive ? 'btn-info' : 'btn-success'}" onclick="openStatusChangeModal(${student.id}, ${!isActive})">${statusBtnText}</button> 
                    <button class="btn-warning" onclick="openEditStudentModal(${student.id})">Edit</button>
                    <button class="btn-danger" onclick="initiateDeleteStudent(${student.id})" title="Delete Permanently"><i class="fas fa-trash"></i></button>
                </td>
            </tr>`;
        
        if(isActive) { 
            activeHtml += rowString; // 🟢 String-এ জমিয়ে রাখা হচ্ছে
            activeCount++;
        } else { 
            inactiveHtml += rowString; // 🟢 String-এ জমিয়ে রাখা হচ্ছে
            inactiveCount++;
        }
    }); 

    // 🟢 নতুন: লুপ শেষ হওয়ার পর একবারে DOM-এ পুশ করা হচ্ছে (এটি সুপার ফাস্ট!)
    activeList.innerHTML = activeHtml;
    inactiveList.innerHTML = inactiveHtml;

    // Load More বাটন যুক্ত করা (আপনার আগের লজিক)
    if (!showAll) {
        const activeTotal = students.filter(s => isStudentCurrentlyActive(s)).length;
        const inactiveTotal = students.filter(s => !isStudentCurrentlyActive(s)).length;

        if (activeTotal > studentDisplayLimit) {
            activeList.innerHTML += `<tr><td colspan="7" style="text-align:center; padding:15px;"><button class="btn-secondary" onclick="loadMoreStudents()" style="width:100%; border-radius:8px;"><i class="fas fa-chevron-down"></i> Load More Students</button></td></tr>`;
        }
        if (inactiveTotal > studentDisplayLimit) {
            inactiveList.innerHTML += `<tr><td colspan="7" style="text-align:center; padding:15px;"><button class="btn-secondary" onclick="loadMoreStudents()" style="width:100%; border-radius:8px;"><i class="fas fa-chevron-down"></i> Load More Students</button></td></tr>`;
        }
    }
}

function loadMoreStudents() {
    studentDisplayLimit += 20; // ক্লিকে আরও ২০ জন বাড়বে
    loadStudentsList(false);
}

function filterStudentLists() {
    const input = document.getElementById('searchStudents');
    const filter = input.value.toUpperCase();
    
    // সার্চ বক্সে কিছু লিখলে সবাইকে একসাথে লোড করবে, নাহলে লিমিটে ফিরে যাবে
    if (filter.length > 0) {
        loadStudentsList(true); 
    } else {
        studentDisplayLimit = 20; 
        loadStudentsList(false);
    }

    searchTable('searchStudents', 'activeStudentsTable');
    searchTable('searchStudents', 'inactiveStudentsTable');
    
    const activeDiv = document.getElementById('activeStudentsContainer');
    const inactiveDiv = document.getElementById('inactiveStudentsContainer');
    
    if (filter.length > 0) {
        activeDiv.style.display = 'block';
        inactiveDiv.style.display = 'block';
    } else {
        switchStudentView(currentStudentView);
    }
}

async function saveFee() { 
    const studentId = parseInt(document.getElementById('feeStudentId').value); 
    let month = document.getElementById('feeRecordMonth').value; 
    const amount = parseFloat(document.getElementById('feeAmount').value); 
    const date = document.getElementById('feeDate').value; 
    const mode = document.getElementById('paymentMode').value; 
    const txnId = document.getElementById('transactionId').value.trim(); 
    
    if (isNaN(amount) || amount <= 0) { Swal.fire('Error','Invalid amount.', 'error'); return; } 
    if (!date) { Swal.fire('Error','Select date.', 'error'); return; } 
    
    const payTypeContainer = document.getElementById('payTypeContainer');
    const payTypeSelect = document.getElementById('payTypeSelect');
    let receiptNo = Date.now().toString().slice(-6); 
    
    let monthsToPay = [month];
    
    if (payTypeContainer.style.display !== 'none' && payTypeSelect.value === 'all') {
        monthsToPay = JSON.parse(payTypeSelect.dataset.dues || '[]');
    }

    const amountPerMonth = monthsToPay.length > 0 ? (amount / monthsToPay.length) : amount;

    // ১. লোকাল মেমরিতে আপডেট করা হলো
    monthsToPay.forEach(m => {
        if (!fees[m]) fees[m] = {}; 
        fees[m][studentId] = { status: 'paid', amount: amountPerMonth, date, mode: mode, transactionId: txnId, receiptNo: receiptNo }; 
    });

    // 🟢 ২. ম্যাজিক শুরু: সাথে সাথে স্ক্রিন আপডেট করে দেওয়া হচ্ছে (কোনো Wait নেই)
    closeModal('feeModal'); 
    renderFees(); // ফিস টেবিল চোখের পলকে আপডেট হবে
    renderDashboard(); // ড্যাশবোর্ডের হিসাব সাথে সাথে মিলে যাবে
    
    const joinedMonths = monthsToPay.join(',');
    
    Swal.fire({ 
        title: 'Payment Recorded!', 
        html: `<p>Payment successful.</p>
               <div style="display:flex; gap:5px; justify-content:center; flex-wrap:wrap;">
                   <button class="btn-like btn-receipt" onclick="generatePaymentReceipt(${studentId}, '${joinedMonths}')">Receipt</button>
                   <button class="btn-like btn-whatsapp" onclick="sendMsg('wa', ${studentId}, '${joinedMonths}', ${amount}, false)">WhatsApp</button>
                   <button class="btn-like btn-sms" onclick="sendMsg('sms', ${studentId}, '${joinedMonths}', ${amount}, false)">SMS</button>
               </div>`, 
        icon: 'success', 
        showConfirmButton: true, 
        confirmButtonText: 'Close',
        confirmButtonColor: '#d33',
        allowOutsideClick: false 
    }); 

    // 🟢 ৩. ব্যাকগ্রাউন্ডে ডেটাবেসে সেভ হবে (কোনো 'await' নেই, তাই অ্যাপ স্লো হবে না)
    saveData().catch(e => console.log("Background sync error:", e)); 
}

// ৩ নম্বর রিপ্লেসমেন্ট: ফিস ট্যাব ফাস্ট করার জন্য
window.renderFees = function() { 
    const feeMonthInput = document.getElementById('feeMonth');
    if (!feeMonthInput) return;
    const selectedMonth = feeMonthInput.value;
    const tableBody = document.querySelector('#feeTable tbody'); 
    if (!tableBody) return;
    
    if (!selectedMonth) { 
        tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">Please select a month first.</td></tr>'; 
        return; 
    } 
    
    let totalCollected = 0, totalDueAmount = 0, dueCount = 0, collectedCount = 0; 
    let tableHtml = '';
    const isPastDue = window.isPastDueDate(selectedMonth); 

    if (!students || students.length === 0) { 
        tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">No students added yet.</td></tr>'; 
        return; 
    }

    students.forEach(student => { 
        if (typeof window.wasStudentActiveDuringMonth === 'function' && !window.wasStudentActiveDuringMonth(student, selectedMonth)) return; 
        
        const feeRecord = (fees && fees[selectedMonth]) ? fees[selectedMonth][student.id] : null;
        const isPaid = feeRecord?.status === 'paid'; 
        const hasGlobalDue = window.checkGlobalDues(student.id); 
        
        const presentDays = window.getPresentCountForMonth(student.id, selectedMonth);
        const hasAttended = presentDays > 0;
        const feeType = student.fee_type || 'monthly';
        const defaultFeeVal = (typeof DEFAULT_FEE !== 'undefined') ? DEFAULT_FEE : 500;
        
        let calculatedFeeAmount = student.fee_amount || defaultFeeVal;
        let classDetailsText = '';
        let isDueNow = false;

        if (feeType === 'per_class') {
            calculatedFeeAmount = presentDays * (student.fee_amount || 0); 
            classDetailsText = `<br><span style="font-size:11px; color:#0ea5e9;">(${presentDays} Classes x ₹${student.fee_amount})</span>`;
            isDueNow = presentDays > 0; 
        } else {
            isDueNow = hasAttended || isPastDue; 
        }
        
        let rowClass = 'pending', statusText = 'Pending', actionButtons = '';
        
        if (isPaid) { 
            totalCollected += (feeRecord.amount || 0); collectedCount++; rowClass = 'paid'; statusText = `Paid (₹${feeRecord.amount})`; 
            
            // 🟢 flex: 1 দেওয়ার ফলে বাটনগুলো সমানভাবে জায়গা নিয়ে নেবে এবং কোনো ফাঁকা জায়গা থাকবে না
            const commonBtnStyle = "flex: 1; height: 32px !important; min-height: 32px !important; padding: 0 10px !important; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; border-radius: 6px; box-sizing: border-box; margin: 0;";
            const iconBtnStyle = "width: 32px !important; height: 32px !important; min-height: 32px !important; flex-shrink: 0; padding: 0 !important; display: inline-flex; align-items: center; justify-content: center; border: none; border-radius: 6px; cursor: pointer; box-sizing: border-box; margin: 0;";

            let paidContactBtns = '';
            let phoneStr = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
            if (phoneStr || student.altPhone) {
                paidContactBtns = `
                    <button onclick="sendMsg('wa', ${student.id}, '${selectedMonth}', ${feeRecord.amount}, false)" title="WhatsApp" style="${iconBtnStyle} background:#25D366; color:#fff;"><i class="fab fa-whatsapp" style="font-size:16px;"></i></button>
                    <button onclick="sendMsg('sms', ${student.id}, '${selectedMonth}', ${feeRecord.amount}, false)" title="SMS" style="${iconBtnStyle} background:#f59e0b; color:#fff;"><i class="fas fa-sms" style="font-size:14px;"></i></button>
                `;
            }

            actionButtons = `
                <div style="display:flex; gap:8px; flex-wrap:nowrap; align-items:center; width:100%;">
                    <button class="btn-receipt" onclick="generatePaymentReceipt(${student.id}, '${selectedMonth}')" style="${commonBtnStyle}">Receipt</button> 
                    ${paidContactBtns}
                    <button class="btn-warning" onclick="openFeeModal(${student.id}, '${selectedMonth}', true)" style="${commonBtnStyle}">Edit</button> 
                    <button class="btn-danger" onclick="unmarkFee(${student.id}, '${selectedMonth}')" style="${commonBtnStyle}">Unmark</button>
                </div>
            `;
        } 
        else {
            // 🟢 NEW: WhatsApp, SMS and Call buttons as square icons next to Record Payment
            let phoneStr = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
            let contactBtns = '';
            
            if (phoneStr) {
                contactBtns = `
                    <a href="tel:${phoneStr}" title="Call" style="width: 36px; height: 36px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#059669; color:#fff; border-radius:8px; text-decoration:none;"><i class="fas fa-phone-alt"></i></a>
                    <button onclick="sendMsg('wa', ${student.id}, '${selectedMonth}')" title="WhatsApp" style="width: 36px; height: 36px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#25D366; color:#fff; border:none; border-radius:8px; cursor:pointer;"><i class="fab fa-whatsapp" style="font-size:18px;"></i></button>
                    <button onclick="sendMsg('sms', ${student.id}, '${selectedMonth}')" title="SMS" style="width: 36px; height: 36px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background:#f59e0b; color:#fff; border:none; border-radius:8px; cursor:pointer;"><i class="fas fa-sms"></i></button>
                `;
            }

            let recordBtn = `<button class="btn-success" onclick="openFeeModal(${student.id}, '${selectedMonth}')" style="flex: 1; padding: 10px;">Record Payment</button>`;
            let combinedButtons = `<div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-top:5px; width:100%;">${recordBtn} ${contactBtns}</div>`;

            if (isDueNow) { 
                dueCount++; totalDueAmount += calculatedFeeAmount; rowClass = 'unpaid'; statusText = `Due: ₹${calculatedFeeAmount} ${classDetailsText}`; 
                actionButtons = combinedButtons;
            } 
            else {
                statusText = feeType === 'per_class' ? 'No Class Done' : 'Pending (Before 10th)'; 
                rowClass = 'pending'; 
                actionButtons = combinedButtons;
                
                if (feeType === 'per_class' && presentDays === 0) {
                    tableHtml += `<tr class="pending"><td>${window.getStudentHtml(student)}</td><td><span style="color:gray;">No Class Done</span></td><td class="action-buttons"></td></tr>`;
                    return; 
                }
            }
        }
        
        if (hasGlobalDue) rowClass += ' has-dues-alert'; 
        tableHtml += `<tr class="${rowClass}"><td>${window.getStudentHtml(student)}</td><td>${statusText}</td><td class="action-buttons" style="padding-top:10px;">${actionButtons}</td></tr>`; 
    }); 
    
    tableBody.innerHTML = tableHtml || '<tr><td colspan="3" style="text-align:center; padding:20px;">No records for this month.</td></tr>';
    
    const summaryDiv = document.getElementById('feeSummary');
    if(summaryDiv) { 
        summaryDiv.innerHTML = `<div onclick="showFeeBreakdown('collected')"><h4>Collected (${collectedCount} students)</h4><p class="summary-collected">₹${totalCollected}</p></div><div onclick="showFeeBreakdown('due')"><h4>Due (${dueCount} students)</h4><p class="summary-due">₹${totalDueAmount}</p></div>`; 
    }
    
    if (typeof window.searchTable === 'function') window.searchTable('searchFees', 'feeTable'); 
};

async function generatePaymentReceipt(studentId, monthStrOrList) { 
    const student = students.find(s => s.id === studentId); 
    const monthArray = monthStrOrList.split(',');
    const baseMonth = monthArray[0];
    const feeRecord = fees[baseMonth]?.[studentId]; 
    if (!student || !feeRecord) return; 
    
    let totalPaidAmount = 0;
    monthArray.forEach(m => {
        if(fees[m]?.[studentId]?.status === 'paid') {
            totalPaidAmount += fees[m][studentId].amount;
        }
    });
    
    const displayMonths = monthArray.map(m => formatMonthYear(m)).join(", ");

    const { jsPDF } = window.jspdf; 
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [105, 148] }); 
    
    if (instituteLogo) { 
        doc.saveGraphicsState(); 
        doc.setGState(new doc.GState({ opacity: 0.08 })); 
        const imgDim = 80; const pageWidth = 105; const pageHeight = 148; 
        doc.addImage(instituteLogo, 'JPEG', (pageWidth - imgDim) / 2, (pageHeight - imgDim) / 2, imgDim, imgDim); 
        doc.restoreGraphicsState(); 
    } 
    
    doc.setDrawColor(0); doc.setLineWidth(0.5); doc.rect(5, 5, 95, 138); 
    let y = 15; 
    
    if (instituteLogo) { doc.addImage(instituteLogo, 'JPEG', 42.5, 8, 20, 20); y = 32; } 
    
    doc.setFontSize(13); doc.setFont("helvetica", "bold"); 
    const titleLines = doc.splitTextToSize(INSTITUTE_NAME, 90); 
    doc.text(titleLines, 52.5, y, {align: "center"}); 
    y += (titleLines.length * 5) + 2; 
    
    doc.setFontSize(11); doc.setFont("helvetica", "normal"); 
    doc.text("PAYMENT RECEIPT", 52.5, y, {align: "center"}); 
    doc.setLineWidth(0.2); doc.line(30, y+1, 75, y+1); y += 10; 
    
    const labelX = 12; const valueX = 48; const lineH = 7; 
    doc.setFontSize(10); 
    
    doc.setFont("helvetica", "normal"); doc.text(`Receipt No:`, labelX, y); 
    const rNo = feeRecord.receiptNo || "LEGACY-" + Math.floor(new Date(feeRecord.date).getTime()/10000).toString().slice(-4);
    doc.setFont("helvetica", "bold"); doc.text(`${rNo}`, valueX, y); y += lineH; 
    
    doc.setFont("helvetica", "normal"); doc.text(`Date:`, labelX, y); 
    const paymentDate = feeRecord.date ? new Date(feeRecord.date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
    doc.setFont("helvetica", "bold"); doc.text(`${paymentDate}`, valueX, y); y += lineH; 
    
    doc.setFont("helvetica", "normal"); doc.text(`Student Name:`, labelX, y); 
    doc.setFont("helvetica", "bold"); doc.text(student.name, valueX, y); y += lineH; 
    
    doc.setFont("helvetica", "normal"); doc.text(`Class/Instrument:`, labelX, y); 
    doc.setFont("helvetica", "bold"); doc.text(student.class || 'N/A', valueX, y); y += lineH; 
    
    doc.setFont("helvetica", "normal"); doc.text(`Fees For Month(s):`, labelX, y); 
    doc.setFont("helvetica", "bold"); 
    const monthLines = doc.splitTextToSize(displayMonths, 45); 
    doc.text(monthLines, valueX, y); 
    y += (monthLines.length * 4) + 3; 
    
    doc.setFont("helvetica", "normal"); doc.text(`Payment Mode:`, labelX, y); 
    doc.setFont("helvetica", "bold"); doc.text(feeRecord.mode || 'Cash', valueX, y); y += lineH; 
    
    if (feeRecord.transactionId) { 
        doc.setFont("helvetica", "normal"); doc.text(`Transaction ID:`, labelX, y); 
        doc.setFont("helvetica", "bold"); 
        const txnLines = doc.splitTextToSize(feeRecord.transactionId, 50); 
        doc.text(txnLines, valueX, y); y += (txnLines.length * 5) + 2; 
    } else { y += 2; }
    
    y += 2; doc.setDrawColor(200); doc.setFillColor(245, 247, 250);
    doc.rect(10, y, 85, 12, 'FD'); 
    doc.setTextColor(0); doc.setFontSize(11); doc.setFont("helvetica", "normal"); 
    doc.text(`Amount Received:`, 15, y+8); 
    doc.setFontSize(14); doc.setFont("helvetica", "bold"); 
    doc.text(`Rs. ${totalPaidAmount}/-`, 90, y+8, {align: 'right'}); 
    
    let sigBaseY = 135; 
    if (authorizedSignature) { doc.addImage(authorizedSignature, 'PNG', 55, sigBaseY - 16, 35, 12); } 
    
    doc.setFontSize(9); doc.setFont("helvetica", "bold"); 
    doc.text(`Authorized Signature`, 72, sigBaseY, {align:"center"}); 
    doc.setFont("helvetica", "italic"); 
    doc.text(`(${MY_NAME})`, 72, sigBaseY + 4, {align:"center"}); 

    const fileName = `Receipt_${student.name.replace(/\s+/g, '_')}.pdf`; 
    if (navigator.canShare && navigator.share) { 
        const pdfBlob = doc.output('blob'); const file = new File([pdfBlob], fileName, { type: 'application/pdf' }); 
        if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Fee Receipt', text: `Payment receipt for ${student.name}` }); } catch (err) { doc.save(fileName); } } else { doc.save(fileName); } 
    } else { doc.save(fileName); } 
}

async function generateIDCard() { 
    const name = document.getElementById('modalStudentName').textContent; 
    const serial = document.getElementById('modalSerialNo').textContent; 
    const student = students.find(s => s.serial_no == serial); 
    if (!student) return; 
    
    const issueDateInput = document.getElementById('idCardIssueDate').value; 
    const endDateInput = document.getElementById('idCardEndDate').value; 
    const issueDateStr = issueDateInput ? new Date(issueDateInput).toLocaleDateString('en-IN') : 'N/A'; 
    const endDateStr = endDateInput ? new Date(endDateInput).toLocaleDateString('en-IN') : null; 
    const dobStr = student.dob ? new Date(student.dob).toLocaleDateString('en-IN') : '-'; 
    
    const { jsPDF } = window.jspdf; 
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [86, 54] }); 
    
    // বাঁ দিকের নীল অংশ
    doc.setFillColor(24, 75, 115); // আপনার ছবির মত গাড় নীল কালার
    doc.rect(0, 0, 30, 54, 'F'); 
    
    // স্টুডেন্টের ছবি (বাঁ দিকে, নীল অংশের ওপর)
    if (student.photo) { 
        doc.addImage(student.photo, 'JPEG', 5, 5, 20, 20); 
        doc.setDrawColor(0, 0, 0); 
        doc.setLineWidth(0.6);
        doc.rect(5, 5, 20, 20);
    } else { 
        doc.setFillColor(200, 200, 200); 
        doc.rect(5, 5, 20, 20, 'F');
        doc.setFontSize(8); 
        doc.setTextColor(0);
        doc.text("No Photo", 15, 16, {align: 'center'}); 
    } 

// --- QR Code ছবির ঠিক নিচে ---
    try {
        const baseUrl = window.location.origin + window.location.pathname;
        const qrText = `${baseUrl}?student=${student.id}&manager=${DOC_ID}`;
        const qr = new QRious({ value: qrText, size: 250, level: 'M' });
        doc.addImage(qr.toDataURL('image/jpeg'), 'JPEG', 6, 28, 18, 18);
    } catch(e) { console.error("QR Code generation failed for ID Card", e); }
    // ------------------------------
    // ডান দিকের জলছাপ লোগো
    if (instituteLogo) { 
        doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.1 })); 
        doc.addImage(instituteLogo, 'JPEG', 40, 9, 36, 36); doc.restoreGraphicsState(); 
    } 
    
    // হেডারের লেখা
    doc.setTextColor(0, 0, 0); doc.setFontSize(7.5); doc.setFont("helvetica", "bold"); 
    const headerLines = doc.splitTextToSize(INSTITUTE_NAME, 52); 
    doc.text(headerLines, 58, 6, {align: "center"}); 
    doc.setDrawColor(24, 75, 115); doc.setLineWidth(0.5); doc.line(33, 12, 83, 12); 
    
    // ডান দিকের টেক্সট ডিটেইলস (X শুরু 33 থেকে)
    let yText = 16; const labelX = 33; const valX = 46; 
    const addField = (label, val) => { 
        doc.setFont("helvetica", "bold"); doc.text(label, labelX, yText); 
        doc.setFont("helvetica", "normal"); 
        const valLines = doc.splitTextToSize(val, 38);
        doc.text(valLines, valX, yText); 
        yText += (valLines.length * 3.5); 
    };
    
    addField("Name:", student.name); 
    addField("ID No:", student.serial_no.toString()); 
    addField("Class:", student.class || '-'); 
    addField("Phone:", student.phone || '-');
    
    doc.setFont("helvetica", "bold"); doc.text("Addr:", labelX, yText); doc.setFont("helvetica", "normal"); 
    const addrLines = doc.splitTextToSize(student.address || '-', 38); 
    doc.text(addrLines, valX, yText); 
    yText += (addrLines.length * 3) + 1; 
    
    
    // Issue and Valid Date
    doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); 
    let validText = `Issued: ${issueDateStr}`; if (endDateStr) validText += ` | Valid: ${endDateStr}`; 
    doc.text(validText, 33, yText); 

    // সিগনেচার
    if (authorizedSignature) { doc.addImage(authorizedSignature, 'PNG', 65, 36, 18, 6); } 
    doc.setFontSize(6); doc.setFont("helvetica", "bold"); doc.text("Auth. Signature:", 83, 43, {align: "right"}); 
    doc.setFont("helvetica", "italic"); doc.text("Srikanta Banerjee", 83, 46, {align: "right"}); 
    
    // নিচের দিকের সবুজ স্ট্রিপ
    doc.setFillColor(67, 160, 130); doc.rect(30, 49, 56, 5, 'F'); 
    doc.setTextColor(255, 255, 255); doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.text("AUTHORIZED STUDENT CARD", 58, 52.5, {align: "center"}); 

    // PDF সেভ করা বা শেয়ার করা
    const fileName = `ID_Card_${student.name}.pdf`; 
    if (navigator.canShare && navigator.share) { 
        const pdfBlob = doc.output('blob'); const file = new File([pdfBlob], fileName, { type: 'application/pdf' }); 
        if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Student ID Card', text: `ID Card for ${student.name}` }); } catch (err) { doc.save(fileName); } } else { doc.save(fileName); } 
    } else { doc.save(fileName); } 
}

// ২ নম্বর রিপ্লেসমেন্ট: অ্যাটেন্ডেন্স ট্যাব ফাস্ট করার জন্য
function renderAttendance() { 
    const dateInput = document.getElementById('attendanceDate').value;
    const tableBody = document.querySelector('#attendanceTable tbody'); 
    if (!dateInput) { tableBody.innerHTML = ''; return; } 

    const selectedDate = new Date(dateInput);
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const currentDayName = days[selectedDate.getDay()];

    const timeInput = document.getElementById('attendanceTime');
    if(!timeInput.value) {
       const now = new Date(); 
       timeInput.value = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    }

    let totalActive = 0, presentCount = 0, absentCount = 0;
    const activeStudents = students.filter(s => isStudentCurrentlyActive(s, dateInput));

    activeStudents.sort((a, b) => {
        const entryA = attendance[dateInput]?.[a.id];
        const entryB = attendance[dateInput]?.[b.id];

        const getScore = (student, entry) => {
            const status = (typeof entry === 'object' && entry !== null) ? entry.status : entry;
            const note = (typeof entry === 'object' && entry !== null && entry.note) ? entry.note.trim() : '';

            if (status === 'present') return 5;                 // ১. সবার ওপরে: Present
            if (status !== 'absent' && note !== '') return 4;   // ২. Present-এর ঠিক নিচে: শুধু ক্লাস নোট
            if (status === 'absent') return 3;                  // ৩. Absent
            if (student.class_day === currentDayName) return 2; // ৪. আজকের ব্যাচ
            return 1;                                           // ৫. বাকিরা
        };

        const scoreA = getScore(a, entryA);
        const scoreB = getScore(b, entryB);

        if (scoreB !== scoreA) {
            return scoreB - scoreA;
        }

        // 🟢 Present (5) বা Absent (3) হলে সর্বশেষ মার্ক করা স্টুডেন্ট আগে থাকবে
        if (scoreA === 5 || scoreA === 3) {
            const markedA = (typeof entryA === 'object' && entryA !== null && entryA.markedAt) ? Number(entryA.markedAt) : 0;
            const markedB = (typeof entryB === 'object' && entryB !== null && entryB.markedAt) ? Number(entryB.markedAt) : 0;
            if (markedB !== markedA) return markedB - markedA;

            const timeA = (typeof entryA === 'object' && entryA !== null && entryA.time) ? entryA.time : "00:00";
            const timeB = (typeof entryB === 'object' && entryB !== null && entryB.time) ? entryB.time : "00:00";
            if (timeB > timeA) return 1;
            if (timeB < timeA) return -1;
        }

        // 🟢 শুধু ক্লাস নোট (4) হলে সর্বশেষ নোট দেওয়া স্টুডেন্ট আগে থাকবে
        if (scoreA === 4) {
            const noteAtA = (typeof entryA === 'object' && entryA !== null && entryA.noteAt) ? Number(entryA.noteAt) : 0;
            const noteAtB = (typeof entryB === 'object' && entryB !== null && entryB.noteAt) ? Number(entryB.noteAt) : 0;
            if (noteAtB !== noteAtA) return noteAtB - noteAtA;
        }

        return 0;
    });

    let tableHtml = '';

    activeStudents.forEach(student => { 
        totalActive++; 

        const entry = attendance[dateInput]?.[student.id];
        const status = (typeof entry === 'object' && entry !== null) ? entry.status : entry; 
        const note = (typeof entry === 'object' && entry?.note) ? entry.note : '';
        
        if (status === 'present') presentCount++;
        else if (status === 'absent') absentCount++;

        const statusText = status === 'present' ? 'Present' : (status === 'absent' ? 'Absent' : 'Not Marked');
        const statusClass = status === 'present' ? 'status-present' : (status === 'absent' ? 'status-absent' : ''); 
        
        const inst = (typeof entry === 'object' && entry !== null && entry.instrument) ? entry.instrument : '';
        const instBadge = inst ? `<br><span style="font-size:10px; color:var(--info); background:rgba(59, 130, 246, 0.1); padding:2px 6px; border-radius:4px; border:1px solid rgba(59, 130, 246, 0.2); display:inline-block; margin-top:3px;">${inst}</span>` : '';

        const isToday = student.class_day === currentDayName;
        const highlightStyle = isToday ? 'border: 1px solid var(--primary); background: rgba(79, 70, 229, 0.05);' : '';

        const noteBtnColor = note ? 'btn-warning' : 'btn-secondary';
        let rowClass = checkGlobalDues(student.id) ? 'has-dues-alert' : '';
        
        tableHtml += `
            <tr style="${highlightStyle}" class="${rowClass}">
                <td>
                    ${getStudentHtml(student)}
                    <div style="font-size:11px; color:#d97706; margin-top:2px; margin-left:55px;">
                        ${note ? '📝 ' + note : ''}
                    </div>
                </td>
                <td class="${statusClass}">${statusText}${instBadge}</td>
                <td class="action-buttons">
                    <button class="btn-success" onclick="markAttendance(${student.id}, 'present')">P</button>
                    <button class="btn-danger" onclick="markAttendance(${student.id}, 'absent')">A</button>
                    <button class="${noteBtnColor}" onclick="addAttendanceNote(${student.id})" title="Edit Note"><i class="fas fa-pencil-alt"></i></button>
                    <button class="btn-secondary" onclick="markAttendance(${student.id}, 'clear')">X</button>
                </td>
            </tr>`;
    }); 

    tableBody.innerHTML = tableHtml;

    if(document.getElementById('attTotalCount')) document.getElementById('attTotalCount').textContent = totalActive;
    if(document.getElementById('attPresentCount')) document.getElementById('attPresentCount').textContent = presentCount;
    if(document.getElementById('attAbsentCount')) document.getElementById('attAbsentCount').textContent = absentCount;

    searchTable('searchAttendance', 'attendanceTable'); 
}

// 🟢 আপডেটেড অ্যাটেন্ডেন্স মার্কিং লজিক (With Multi-Class Selection Checkboxes)
window.markAttendance = async function(studentId, status) {
    const date = document.getElementById('attendanceDate').value; 
    if (!date) { Swal.fire('Alert','Please select a date.', 'warning'); return; } 
    
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    if (!attendance[date]) attendance[date] = {}; 
    
    const currentEntry = attendance[date][studentId];
    let existingNote = '';
    let existingInst = '';
    
    if (typeof currentEntry === 'object' && currentEntry !== null) {
        existingNote = currentEntry.note || '';
        existingInst = currentEntry.instrument || '';
    }

    if (status === 'clear') { 
        if (existingNote) {
            attendance[date][studentId] = {
                ...currentEntry,
                status: null,
                time: '',
                note: existingNote,
                instrument: existingInst
            };
        } else {
            delete attendance[date][studentId]; 

            const user = firebase.auth().currentUser;
            if(user) {
                const monthStr = date.substring(0, 7); // YYYY-MM
                const deletePath = `records.${date}.${studentId}`;
                db.collection(COLLECTION_NAME).doc(user.uid).collection('attendance').doc(monthStr).update({
                    [deletePath]: firebase.firestore.FieldValue.delete()
                }).catch(e => console.log("Delete queued for offline sync."));
            }
        }
    } else {
        let timeToSave = document.getElementById('attendanceTime').value; 
        if (!timeToSave) { 
            const now = new Date(); 
            timeToSave = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`; 
        }

        let selectedInstrument = existingInst;

        // 🟢 NEW: একাধিক ক্লাস থাকলে Checkbox এর মাধ্যমে সিলেক্ট করার অপশন
        if (status === 'present' || status === 'absent') {
            let classList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : ['Music'];

            if (classList.length > 1) {
                let checkboxesHtml = '<div style="display:flex; flex-direction:column; gap:8px; text-align:left; margin-top:15px;">';
                classList.forEach(c => {
                    // আগে থেকে সেভ করা থাকলে অটোমেটিক টিক (✓) দেওয়া থাকবে
                    let isChecked = existingInst.includes(c) ? 'checked' : '';
                    checkboxesHtml += `
                        <label style="display:flex; align-items:center; background:var(--bg-input); padding:10px 15px; border-radius:8px; border:1px solid var(--border-color); cursor:pointer; transition:0.2s;">
                            <input type="checkbox" class="swal-att-inst-cb" value="${c}" ${isChecked} style="width:18px; height:18px; margin:0 12px 0 0; accent-color:var(--primary); cursor:pointer;">
                            <span style="font-size:14px; font-weight:600; color:var(--text-main);">${c}</span>
                        </label>
                    `;
                });
                checkboxesHtml += '</div>';

                const { value: formValues, isConfirmed } = await Swal.fire({
                    title: 'Select Classes',
                    html: `
                        <p style="font-size:13px; color:var(--text-muted); margin:0;">Which classes is <b>${student.name.split(' ')[0]}</b> attending today?</p>
                        ${checkboxesHtml}
                    `,
                    showCancelButton: true,
                    confirmButtonText: 'Save Attendance',
                    confirmButtonColor: 'var(--success)',
                    preConfirm: () => {
                        const cbs = document.querySelectorAll('.swal-att-inst-cb:checked');
                        let selected = [];
                        cbs.forEach(cb => selected.push(cb.value));
                        
                        if(selected.length === 0) {
                            Swal.showValidationMessage('Please select at least one class!');
                            return false;
                        }
                        // একাধিক ক্লাস কমা (,) দিয়ে যুক্ত করা হচ্ছে
                        return selected.join(', '); 
                    }
                });

                if (isConfirmed && formValues) {
                    selectedInstrument = formValues;
                } else {
                    return; // User cancelled
                }
            } else if (classList.length === 1) {
                selectedInstrument = classList[0];
            }
        }
        
        attendance[date][studentId] = { 
            status: status, 
            time: timeToSave,
            note: existingNote,
            instrument: selectedInstrument,
            markedAt: Date.now()
        }; 
    }
    
    renderAttendance(); 
    saveData().catch(err => console.log("Background Sync Pending...")); 
};

// 🟢 রিয়েল-টাইম ডুপ্লিকেট নোট চেকার
window.checkNoteRealtime = function(studentId, inputVal, currentDate) {
    const warningDiv = document.getElementById('note-duplicate-warning');
    if(!inputVal.trim()) { warningDiv.style.display = 'none'; return; }
    
    let isDuplicate = false;
    let duplicateDate = '';
    
    for (const pastDate in attendance) {
        if (pastDate !== currentDate && attendance[pastDate] && attendance[pastDate][studentId]) {
            const pastEntry = attendance[pastDate][studentId];
            const pastNote = (typeof pastEntry === 'object' && pastEntry.note) ? pastEntry.note.trim() : '';
            if (pastNote !== "" && pastNote.toLowerCase() === inputVal.trim().toLowerCase()) {
                isDuplicate = true;
                duplicateDate = pastDate;
                break;
            }
        }
    }
    
    if(isDuplicate) {
        const formattedDate = new Date(duplicateDate).toLocaleDateString('en-IN');
        warningDiv.innerHTML = `<i class="fas fa-exclamation-triangle"></i> <b>Warning:</b> এই নোটটি আগে <b>${formattedDate}</b> তারিখে দেওয়া হয়েছে!`;
        warningDiv.style.display = 'block';
    } else {
        warningDiv.style.display = 'none';
    }
};
// 🟢 ক্লাস নোটের সিমিলার সাজেশন দেখানোর ফাংশন
window.showNoteSuggestions = function(studentId, inputVal) {
    const suggestionBox = document.getElementById('note-suggestions-container');
    const val = inputVal.trim().toLowerCase();
    
    if (!val) {
        suggestionBox.style.display = 'none';
        return;
    }

    // ওই স্টুডেন্টের আগের সব নোট বের করা
    let pastNotes = [];
    for (const d in attendance) {
        const entry = attendance[d]?.[studentId];
        if (entry && entry.note) {
            const n = entry.note.trim();
            if (n && !pastNotes.includes(n)) {
                pastNotes.push(n);
            }
        }
    }

    // টাইপ করা লেখার সাথে মিলে যায় এমন নোট খোঁজা
    const matchedNotes = pastNotes.filter(n => n.toLowerCase().includes(val) && n.toLowerCase() !== val);

    if (matchedNotes.length > 0) {
        let html = '';
        matchedNotes.forEach(note => {
            const safeNote = note.replace(/'/g, "\\'").replace(/"/g, '&quot;');
            html += `<div style="padding: 10px; border-bottom: 1px solid var(--border-color); font-size: 13px; cursor: pointer; color: var(--text-main); background: var(--bg-card);" 
                          onclick="document.getElementById('swal-custom-note').value = '${safeNote}'; document.getElementById('note-suggestions-container').style.display='none'; checkNoteRealtime(${studentId}, '${safeNote}', document.getElementById('attendanceDate').value);">
                          <i class="fas fa-history" style="color:var(--text-muted); margin-right:5px;"></i> ${note}
                     </div>`;
        });
        suggestionBox.innerHTML = html;
        suggestionBox.style.display = 'block';
    } else {
        suggestionBox.style.display = 'none';
    }
};

// 🟢 আপডেটেড addAttendanceNote ফাংশন (Duplicate Popup Removed)
async function addAttendanceNote(studentId) {
    const date = document.getElementById('attendanceDate').value;
    if (!date) { Swal.fire('Alert', 'Please select a date first.', 'warning'); return; }
    
    const currentEntry = attendance[date]?.[studentId] || {};
    const existingNote = currentEntry.note || '';

    const { value: text, isConfirmed } = await Swal.fire({
        title: 'Class Progress Note',
        html: `
            <label style="font-size:13px; color:var(--text-main); margin-bottom:8px; display:block; text-align:left;">আজ ক্লাসে কি শেখানো হলো?</label>
            <textarea id="swal-custom-note" class="swal2-textarea" placeholder="যেমন: C Major Scale শেখানো হয়েছে..." style="margin:0; width:100%; box-sizing:border-box; font-size: 14px; padding: 12px;" oninput="checkNoteRealtime(${studentId}, this.value, '${date}'); showNoteSuggestions(${studentId}, this.value);">${existingNote}</textarea>
            
            <div id="note-suggestions-container" style="display:none; max-height:120px; overflow-y:auto; border:1px solid var(--border-color); border-radius:6px; margin-top:5px; text-align:left; box-shadow:0 4px 6px rgba(0,0,0,0.1);"></div>
            
            <div id="note-duplicate-warning" style="display:none; color:#b45309; background:#fef3c7; border:1px solid #fcd34d; padding:8px 10px; border-radius:6px; font-size:12px; margin-top:8px; text-align:left;"></div>
            
            <button type="button" class="btn-info" onclick="saveTempNoteAndOpenMaterial(${studentId}, '${date}')" style="width:100%; margin-top:15px; background-color: #0ea5e9; border-radius: 8px; padding: 10px; font-size: 14px; border: none; color: white; cursor: pointer;">
                <i class="fas fa-book-open"></i> Send Study Material
            </button>
        `,
        showCancelButton: true,
        confirmButtonText: 'Save Note',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: '#ef4444',
        allowOutsideClick: false,
        didOpen: () => {
            if(existingNote) checkNoteRealtime(studentId, existingNote, date);
        },
        preConfirm: () => {
            return document.getElementById('swal-custom-note').value;
        }
    });

    if (isConfirmed && text !== undefined) {
        const newNoteTrimmed = text.trim();

        const noteAtVal = newNoteTrimmed
            ? ((newNoteTrimmed === existingNote.trim() && currentEntry.noteAt) ? currentEntry.noteAt : Date.now())
            : null;

        if (!attendance[date]) attendance[date] = {};
        attendance[date][studentId] = {
            ...currentEntry,
            note: newNoteTrimmed,
            noteAt: noteAtVal
        };
        
        renderAttendance();
        saveData().catch(e => console.log("Note saved locally."));

        if (newNoteTrimmed !== "") {
            const student = students.find(s => s.id === studentId);
            const safeNote = newNoteTrimmed.replace(/'/g, "\\'").replace(/"/g, '&quot;');
            
            Swal.fire({
                title: 'Note Saved!',
                html: `
                    <p style="font-size:14px; color:#666;">Send to <b>${student.name}</b>?</p>
                    <div style="display:flex; gap:10px; justify-content:center; margin-top:15px;">
                        <button class="btn-whatsapp" onclick="sendNoteAction('wa', ${studentId}, '${safeNote}', '${date}')" style="padding:10px 20px !important;">
                            <i class="fab fa-whatsapp"></i> WhatsApp
                        </button>
                        <button class="btn-sms" onclick="sendNoteAction('sms', ${studentId}, '${safeNote}', '${date}')" style="padding:10px 20px !important;">
                            <i class="fas fa-sms"></i> SMS
                        </button>
                    </div>
                `,
                icon: 'success',
                showConfirmButton: true,
                confirmButtonText: 'Close',
                confirmButtonColor: '#d33'
            });
        } else {
            const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
            Toast.fire({ icon: 'success', title: 'Note cleared' });
        }
    }
}

// 🟢 নির্দিষ্ট স্টুডেন্টকে Material পাঠানোর ফাংশন
// 🟢 NEW: Material ওপেন করার আগে নোট সেভ করে রাখার ফাংশন
window.saveTempNoteAndOpenMaterial = function(studentId, date) {
    const noteElement = document.getElementById('swal-custom-note');
    if (noteElement) {
        const typedNote = noteElement.value; // টাইপ করা লেখাটা ধরে নিলাম
        
        // লোকাল মেমরিতে সাথে সাথে সেভ করে দিলাম
        if (!attendance[date]) attendance[date] = {};
        const currentEntry = attendance[date][studentId] || {};
        
        const typedNoteTrimmed = typedNote.trim();
        const prevNote = (currentEntry.note || '').trim();
        attendance[date][studentId] = {
            ...currentEntry,
            note: typedNote,
            noteAt: typedNoteTrimmed
                ? ((typedNoteTrimmed === prevNote && currentEntry.noteAt) ? currentEntry.noteAt : Date.now())
                : null
        };
        if (typeof renderAttendance === 'function') renderAttendance();
        
        // ব্যাকগ্রাউন্ডে ডাটাবেসে সেভ করার কমান্ড দিয়ে রাখলাম
        saveData().catch(e => console.log("Temp note saved locally."));
    }
    
    // এবার Material সিলেক্ট করার পপআপটা খুলবে
    openMaterialSelectorForStudent(studentId);
};
window.openMaterialSelectorForStudent = async function(studentId) {
    const student = students.find(s => s.id === studentId);
    if(!student) return;

    let matHtml = globalMaterials.map(m => {
        let icon = m.type === 'video' ? '🎬' : (m.type === 'pdf' ? '📄' : '🎵');
        return `
            <div onclick="sendSpecificMaterialToStudent(${studentId}, ${m.id})" style="padding:12px; border-bottom:1px solid var(--border-color); cursor:pointer; text-align:left; background:var(--bg-input); margin-bottom:8px; border-radius:8px; border-left:4px solid var(--primary); transition:0.2s;">
                <div style="font-weight:600; font-size:14px; color:var(--text-main); margin-bottom:4px;">${icon} ${m.title}</div>
                <span style="font-size:11px; background:var(--bg-card); padding:2px 6px; border-radius:4px; color:var(--text-muted); border:1px solid var(--border-color);">${m.category}</span>
            </div>`;
    }).join('');

    if(globalMaterials.length === 0) matHtml = '<p style="font-size:13px; color:gray;">No materials in library yet.</p>';

    Swal.fire({
        title: `Send to ${student.name.split(' ')[0]}`,
        html: `
            <input type="text" id="search-mat-for-student" placeholder="🔍 Search material..." class="swal2-input" onkeyup="filterMatForStudent()" style="width:95%; max-width:100%; display:block; box-sizing:border-box; margin: 0 auto 15px auto; font-size:14px;">
            <div id="mat-list-for-student" style="max-height: 250px; overflow-y: auto; padding-right:5px;">
                ${matHtml}
            </div>
            <button class="btn-danger" onclick="addAttendanceNote(${studentId})" style="width:100%; margin-top:15px;"><i class="fas fa-arrow-left"></i> Back to Note</button>
        `,
        showConfirmButton: false,
        showCancelButton: false,
        allowOutsideClick: false
    });
};

// 🟢 Search Material Function
window.filterMatForStudent = function() {
    const filter = document.getElementById('search-mat-for-student').value.toLowerCase();
    const container = document.getElementById('mat-list-for-student');
    const divs = container.children;
    for(let i=0; i<divs.length; i++) {
        if(divs[i].textContent.toLowerCase().indexOf(filter) > -1) {
            divs[i].style.display = "";
        } else {
            divs[i].style.display = "none";
        }
    }
};

// 🟢 Portal বা WhatsApp-এ Material পাঠানো
window.sendSpecificMaterialToStudent = async function(studentId, matId) {
    const material = globalMaterials.find(m => m.id === matId);
    if(!material) return;
    
    Swal.fire({
        title: 'Send Material',
        text: material.title,
        showCancelButton: true,
        showDenyButton: true,
        confirmButtonText: '<i class="fas fa-paper-plane"></i> To Portal',
        denyButtonText: '<i class="fab fa-whatsapp"></i> WhatsApp',
        cancelButtonText: 'Back',
        confirmButtonColor: 'var(--primary)',
        denyButtonColor: '#25D366',
        cancelButtonColor: '#ef4444', // 🟢 Back button made Red
        allowOutsideClick: false
    }).then((res) => {
        if (res.isConfirmed) {
            assignMaterialToStudent(studentId, material);
            setTimeout(() => addAttendanceNote(studentId), 1500);
        } else if (res.isDenied) {
            sendMaterialViaWhatsApp(studentId, material);
            addAttendanceNote(studentId); 
        } else {
            openMaterialSelectorForStudent(studentId); 
        }
    });
};

async function unmarkFee(studentId, month) { 
    Swal.fire({ 
        title: 'Unmark Payment?', 
        text: "Are you sure you want to delete this payment?", 
        icon: 'warning', 
        showCancelButton: true, 
        confirmButtonText: 'Yes, Delete',
        cancelButtonText: 'No',
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        allowOutsideClick: false 
    }).then(async (result) => { 
        if (result.isConfirmed) {
            
            if (fees[month] && fees[month][studentId]) { 
                delete fees[month][studentId]; 
            }
            
            renderFees(); 

            const user = firebase.auth().currentUser;
            if (user) {
                const fieldPath = `records.${month}.${studentId}`;
                // ফিস এর month ভেরিয়েবলটাই YYYY-MM ফরম্যাটে থাকে, তাই ওটাই ডকুমেন্ট আইডি হবে
                db.collection(COLLECTION_NAME).doc(user.uid).collection('fees').doc(month).update({
                    [fieldPath]: firebase.firestore.FieldValue.delete()
                }).catch(err => console.log("Offline mode: Delete queued for sync."));
            }

            const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
            Toast.fire({ icon: 'success', title: 'Payment removed' });
        } 
    }); 
}
        

function getDueMonthsRawList(studentId) {
    const s = students.find(x => x.id === studentId); 
    if (!s) return []; 
    const dueMonthsRaw = []; 
    const now = new Date(); 
    let iterDate = new Date(s.joining_date);
    if(isNaN(iterDate.getTime())) return [];
    iterDate.setDate(1);
    while (iterDate <= now) { 
        const y = iterDate.getFullYear(); 
        const m = iterDate.getMonth() + 1; 
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`; 
        if (wasStudentActiveDuringMonth(s, monthStr) && isMonthDue(monthStr) && fees[monthStr]?.[studentId]?.status !== 'paid') { 
            dueMonthsRaw.push(monthStr); 
        } 
        iterDate.setMonth(iterDate.getMonth() + 1); 
    } 
    return dueMonthsRaw; 
}

window.changeMonthCount = function(delta) {
        let input = document.getElementById('feeMonthCount');
        let current = parseInt(input.value) || 1;
        current += delta;
        if(current < 1) current = 1;
        if(current > 12) current = 12; // একসাথে সর্বোচ্চ ১২ মাস
        input.value = current;
        updateMultiFeeAmount();
    };

    window.updateMultiFeeAmount = function() {
        const studentId = parseInt(document.getElementById('feeStudentId').value);
        const student = students.find(s => s.id === studentId);
        if(!student) return;
        
        let count = parseInt(document.getElementById('feeMonthCount').value) || 1;
        document.getElementById('feeAmount').value = count * (student.fee_amount || DEFAULT_FEE);
        
        const startMonth = document.getElementById('feeRecordMonth').value; 
        const displaySpan = document.getElementById('multiMonthDisplay');
        
        let monthsArr = [];
        let [y, m] = startMonth.split('-').map(Number);
        for(let i=0; i<count; i++) {
            let iterM = m + i;
            let iterY = y;
            if(iterM > 12) {
                iterY += Math.floor((iterM - 1) / 12);
                iterM = ((iterM - 1) % 12) + 1;
            }
            monthsArr.push(`${iterY}-${iterM.toString().padStart(2,'0')}`);
        }
        
        if(count === 1) {
            displaySpan.innerHTML = `Paying for: <b>${formatMonthYear(monthsArr[0])}</b>`;
        } else {
            displaySpan.innerHTML = `Paying for <b>${count} Months</b>:<br> <span style="color:var(--primary);">${formatMonthYear(monthsArr[0])} to ${formatMonthYear(monthsArr[monthsArr.length-1])}</span>`;
        }
        
        document.getElementById('feeRecordMonth').dataset.bulkMonths = JSON.stringify(monthsArr);
    };

let currentAdvanceCount = 0;

    function openFeeModal(studentId, currentMonth, isEdit = false) { 
        const modal = document.getElementById('feeModal');
        const student = students.find(s => s.id === studentId); 
        if(!student) return;

        document.getElementById('feeStudentId').value = studentId; 
        document.getElementById('feeDate').valueAsDate = new Date();
        document.getElementById('transactionId').value = '';

        const listContainer = document.getElementById('dueMonthsCheckboxList');
        listContainer.innerHTML = '';

        // বর্তমান মাসের স্ট্রিং বের করা
        const now = new Date();
        const realCurrentMonthStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}`;
        const targetMonthStr = currentMonth;

        if (isEdit) {
            document.getElementById('feeModalTitle').textContent = `Edit Fee`;
            document.getElementById('monthSelectionGroup').style.display = 'none';
            const record = fees[currentMonth]?.[studentId];
            document.getElementById('feeAmount').value = record ? record.amount : student.fee_amount;
            document.getElementById('feeAmount').readOnly = false;
            document.getElementById('paymentSummaryDisplay').innerHTML = `Editing for: <b>${formatMonthYear(currentMonth)}</b>`;
            document.getElementById('feeModal').dataset.finalMonths = JSON.stringify([currentMonth]);
        } else {
            document.getElementById('feeModalTitle').textContent = `Record Payment`;
            document.getElementById('monthSelectionGroup').style.display = 'block';
            document.getElementById('feeAmount').readOnly = false;

            let iterDate = new Date(student.joining_date);
            iterDate.setDate(1);
            
            let targetDate = new Date(targetMonthStr + '-01');
            let realCurrentDate = new Date(realCurrentMonthStr + '-01');
            let upperLimitDate = targetDate > realCurrentDate ? targetDate : realCurrentDate;
            
            let foundDuesOrAdvance = false;
            
            while (iterDate <= upperLimitDate) {
                const mStr = `${iterDate.getFullYear()}-${(iterDate.getMonth() + 1).toString().padStart(2, '0')}`;
                
                if (wasStudentActiveDuringMonth(student, mStr) && fees[mStr]?.[studentId]?.status !== 'paid') {
                    foundDuesOrAdvance = true;
                    
                    const isDue = isMonthDue(mStr);
                    const isCurrent = mStr === realCurrentMonthStr;
                    const isAdvance = new Date(mStr + '-01') > realCurrentDate;
                    
                    // 🟢 থিম সাপোর্টেড কালার লজিক (ডার্ক মোড ফিক্সড)
                    let badgeLabel = '';
                    let textColor = 'var(--text-main)';
                    let rowBgColor = 'var(--bg-input)';
                    let borderColor = 'var(--border-color)';
                    
                    // Due বা Current Month হলে শুধু টেক্সট এবং ব্যাজ লাল হবে, ব্যাকগ্রাউন্ড থিমের কালারেই থাকবে
                    if(isDue && !isCurrent) {
                        badgeLabel = '<span style="font-size:10px; color:#fff; background:var(--danger); padding:2px 6px; border-radius:4px; margin-left:5px;">DUE</span>';
                        textColor = 'var(--danger)'; 
                    } else if(isCurrent) {
                        badgeLabel = '<span style="font-size:10px; color:#fff; background:var(--danger); padding:2px 6px; border-radius:4px; margin-left:5px;">CURRENT</span>';
                        textColor = 'var(--danger)';
                    } else if(isAdvance) {
                        badgeLabel = '<span style="font-size:10px; color:var(--info); background:rgba(59, 130, 246, 0.1); padding:2px 6px; border-radius:4px; margin-left:5px;">ADVANCE</span>';
                        textColor = 'var(--info)';
                    }

                    listContainer.innerHTML += `
                        <label style="display:flex; align-items:center; justify-content:space-between; background:${rowBgColor}; padding:8px 10px; border-radius:6px; cursor:pointer; border:1px solid ${borderColor}; margin-bottom: 4px;">
                            <div style="font-size:13px; font-weight:700; color:${textColor}; display:flex; align-items:center;">
                                ${formatMonthYear(mStr)} ${badgeLabel}
                            </div>
                            <input type="checkbox" class="fee-month-checkbox" value="${mStr}" 
                                onchange="updateFeeCalculations()" 
                                style="width:16px; height:16px; cursor:pointer; accent-color: #10b981;" 
                                checked>
                        </label>
                    `;
                }
                iterDate.setMonth(iterDate.getMonth() + 1);
            }

            if(!foundDuesOrAdvance) {
                listContainer.innerHTML = '<p style="font-size:12px; color:gray; text-align:center; margin:10px 0;">No pending dues or advance available.</p>';
            }
            updateFeeCalculations();
        }
        modal.style.display = 'flex'; 
    }

    window.updateFeeCalculations = function() {
        const studentId = parseInt(document.getElementById('feeStudentId').value);
        const student = students.find(s => s.id === studentId);
        if(!student) return;

        const monthlyFee = student.fee_amount || DEFAULT_FEE;
        
        let selectedMonths = [];
        const checkboxes = document.querySelectorAll('.fee-month-checkbox:checked');
        checkboxes.forEach(cb => selectedMonths.push(cb.value));

        selectedMonths.sort((a, b) => new Date(a + '-01') - new Date(b + '-01'));

        document.getElementById('feeAmount').value = selectedMonths.length * monthlyFee;
        document.getElementById('feeModal').dataset.finalMonths = JSON.stringify(selectedMonths);

        const summary = document.getElementById('paymentSummaryDisplay');
        if(selectedMonths.length > 0) {
            summary.innerHTML = `Paying for <b>${selectedMonths.length} Months</b>:<br><span style="color:var(--text-main); font-weight:500;">${selectedMonths.map(m => formatMonthYear(m)).join(', ')}</span>`;
        } else {
            summary.innerHTML = "<span style='color:var(--danger);'>Please select at least one month.</span>";
        }
    };

    async function saveFee() { 
        const studentId = parseInt(document.getElementById('feeStudentId').value); 
        const amount = parseFloat(document.getElementById('feeAmount').value); 
        const date = document.getElementById('feeDate').value; 
        const mode = document.getElementById('paymentMode').value; 
        const txnId = document.getElementById('transactionId').value.trim(); 
        const finalMonths = JSON.parse(document.getElementById('feeModal').dataset.finalMonths || '[]');

        if (finalMonths.length === 0) { Swal.fire('Alert','Select at least one month.', 'warning'); return; }
        if (isNaN(amount) || amount <= 0) { Swal.fire('Error','Amount required.', 'error'); return; } 
        if (!date) { Swal.fire('Error','Payment date required.', 'error'); return; } 
        
        let receiptNo = Date.now().toString().slice(-6); 
        const amountPerMonth = amount / finalMonths.length;

        finalMonths.forEach(m => {
            if (!fees[m]) fees[m] = {}; 
            fees[m][studentId] = { status: 'paid', amount: amountPerMonth, date, mode, transactionId: txnId, receiptNo }; 
        });

        closeModal('feeModal'); 
        renderFees(); 
        renderDashboard(); 
        
        const joinedMonths = finalMonths.join(',');
        
        // 🟢 NEW: Payment Success Popup with WhatsApp, SMS, and Receipt sharing options
        Swal.fire({ 
            title: 'Payment Saved!', 
            html: `<p style="font-size:14px; margin-bottom:15px;">Payment of ₹${amount} recorded successfully.</p>
                   <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:nowrap;">
                       <button class="btn-like btn-receipt" style="padding:10px 6px; flex:1; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="generatePaymentReceipt(${studentId}, '${joinedMonths}')"><i class="fas fa-file-pdf"></i> Receipt</button>
                       <button class="btn-like btn-whatsapp" style="padding:10px 8px; flex:1.35; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="sendMsg('wa', ${studentId}, '${joinedMonths}', ${amount}, false)"><i class="fab fa-whatsapp"></i> WhatsApp</button>
                       <button class="btn-like btn-sms" style="padding:10px 6px; flex:0.85; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="sendMsg('sms', ${studentId}, '${joinedMonths}', ${amount}, false)"><i class="fas fa-sms"></i> SMS</button>
                   </div>
                   <p style="font-size:11px; color:var(--text-muted); margin-top:12px;">* Click Receipt to generate PDF & share directly to WhatsApp.</p>`, 
            icon: 'success',
            confirmButtonText: 'Done / Close',
            confirmButtonColor: '#d33',
            allowOutsideClick: false
        }); 

        saveData().catch(e => console.log("Offline sync pending")); 
    }

function showStudentDetails(studentId) { 
    const student = students.find(s => s.id === studentId); 
    if (!student) return; 
    currentlyViewingStudentId = studentId;

    document.getElementById('modalStudentName').textContent = student.name; 
    document.getElementById('modalSerialNo').textContent = student.serial_no; 
    
    const className = student.class || 'Music Class';
    document.getElementById('modalClass').innerHTML = `<span style="display: inline-block; background: #000000; color: #ffffff; padding: 5px 15px; border-radius: 20px; font-size: 13px; font-weight: 500; margin-top: 5px; box-shadow: 0 2px 5px rgba(0,0,0,0.2);">🎵 ${className}</span>`;
    document.getElementById('modalDayTime').textContent = (student.class_day || '') + " " + (student.class_time ? formatTime12H(student.class_time) : ''); 
    const feeTypeText = student.fee_type === 'per_class' ? '/ Class' : '/ Month';
document.getElementById('modalFeeAmount').textContent = `₹${student.fee_amount || DEFAULT_FEE} ${feeTypeText}`; 
    document.getElementById('modalGuardianName').textContent = student.guardian || 'N/A'; 
    
    // 🟢 NEW: প্রাইমারি এবং অল্টারনেট দুটো নম্বরই দেখানোর লজিক
    let phoneDisplay = 'N/A';
    if (student.phone && student.altPhone) {
        phoneDisplay = `${student.phone}, ${student.altPhone}`;
    } else if (student.phone) {
        phoneDisplay = student.phone;
    } else if (student.altPhone) {
        phoneDisplay = student.altPhone;
    }
    document.getElementById('modalPhone').innerHTML = phoneDisplay;
    
    document.getElementById('modalEmail').innerHTML = student.email ? `${student.email}` : 'N/A'; 
    document.getElementById('modalAddress').textContent = student.address || 'N/A'; 
    
    // 🟢 Load Personal Notice in Modal
    const currentNotice = student.personal_notice || '';
    document.getElementById('currentNoticeDisplay').innerHTML = currentNotice ? `Current Notice: <span>${currentNotice}</span>` : 'No active notice.';
    document.getElementById('personalNoticeInput').value = currentNotice;
    
    let dobDisplay = 'N/A';
    if(student.dob) {
        const dateStr = new Date(student.dob).toLocaleDateString('en-IN');
        const ageStr = calculateAge(student.dob);
        
        dobDisplay = `${dateStr} <br><span style="font-size:11px; color: #000000; font-weight:600; background: #e2e8f0; padding: 2px 6px; border-radius: 4px; margin-top: 4px; display: inline-block;">(Age: ${ageStr})</span>`;
    }
    document.getElementById('modalDOB').innerHTML = dobDisplay; 
    // 🟢 Student Profile Popup-এ Gender দেখানোর লজিক
    let genderEl = document.getElementById('modalGender');
    if (!genderEl) {
        const dobEl = document.getElementById('modalDOB');
        if (dobEl && dobEl.parentElement) {
            const genderRow = document.createElement('div');
            genderRow.id = 'modalGenderRow';
            genderRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding: 8px 0; border-bottom: 1px dashed var(--border-color); font-size: 13px;';
            genderRow.innerHTML = `<span style="font-weight:600; color:var(--text-muted);"><i class="fas fa-venus-mars" style="color:var(--primary); margin-right:5px;"></i>Gender:</span> <span id="modalGender" style="font-weight:700; color:var(--text-main);"></span>`;
            dobEl.parentElement.insertAdjacentElement('afterend', genderRow);
            genderEl = document.getElementById('modalGender');
        }
    }
    if (genderEl) {
        genderEl.textContent = student.gender || 'Not Set';
    }
    // 🟢 Gender-এর ঠিক নিচে Note দেখানোর লজিক (Note থাকলেই শো হবে)
    const gRow = document.getElementById('modalGenderRow');
    let noteRowEl = document.getElementById('modalStudentNoteRow');
    if (!noteRowEl) {
        noteRowEl = document.createElement('div');
        noteRowEl.id = 'modalStudentNoteRow';
        noteRowEl.style.cssText = 'display:none; justify-content:space-between; align-items:flex-start; padding: 8px 0; border-bottom: 1px dashed var(--border-color); font-size: 13px; gap: 10px;';
        noteRowEl.innerHTML = `<span style="font-weight:600; color:var(--text-muted); flex-shrink:0;"><i class="fas fa-sticky-note" style="color:var(--primary); margin-right:5px;"></i>Note:</span> <span id="modalStudentNote" style="font-weight:600; color:var(--text-main); text-align:right; word-break:break-word;"></span>`;
    }
    if (gRow) {
        gRow.insertAdjacentElement('afterend', noteRowEl);
    }

    const noteEl = document.getElementById('modalStudentNote');
    if (noteEl && noteRowEl) {
        if (student.note && String(student.note).trim() !== '') {
            noteEl.textContent = student.note;
            noteRowEl.style.display = 'flex';
        } else {
            noteEl.textContent = '';
            noteRowEl.style.display = 'none';
        }
    }
    
// 🟢 FIX: Joining Date এর নিচে Total Active Duration যোগ করা হলো
// 🟢 FIX: Joining Date এর নিচে Total Active Duration যোগ করা হলো (Clickable)
let activeDurStr = window.calculateTotalActiveDuration(student);
document.getElementById('modalJoiningDate').innerHTML = `${new Date(student.joining_date).toLocaleDateString('en-IN')} <br><span onclick="window.showActivePeriodsDetails(${student.id})" title="Click to view details" style="font-size:11px; color: var(--primary); font-weight:700; background: var(--bg-body); padding: 3px 8px; border-radius: 6px; margin-top: 6px; display: inline-block; border: 1px solid var(--border-color); cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.05); transition: 0.2s;"><i class="fas fa-clock"></i> Active: ${activeDurStr}</span>`;

    // 🟢 Inactive Calculation Logic শুরু
    const inactiveBox = document.getElementById('modalInactiveStatusBox');
    if (student.status && student.status.history && student.status.history.length > 0) {
        const sortedHistory = [...student.status.history].sort((a, b) => new Date(b.date) - new Date(a.date));
        
        // যদি স্টুডেন্ট বর্তমানে Inactive থাকে
        if (sortedHistory[0].status === 'Inactive') {
            const inactiveDate = new Date(sortedHistory[0].date);
            const today = new Date();
            
            let y = today.getFullYear() - inactiveDate.getFullYear();
            let m = today.getMonth() - inactiveDate.getMonth();
            let d = today.getDate() - inactiveDate.getDate();
            
            if (d < 0) { 
                m--; 
                const lm = new Date(today.getFullYear(), today.getMonth(), 0); 
                d += lm.getDate(); 
            }
            if (m < 0) { 
                y--; 
                m += 12; 
            }
            
            let dur = [];
            if (y > 0) dur.push(y + ' Yrs');
            if (m > 0) dur.push(m + ' Mths');
            if (d > 0) dur.push(d + ' Days');
            if (dur.length === 0) dur.push('Today');
            
            const formattedInactiveDate = inactiveDate.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
            
            // 🟢 FIX: বক্সে লেখাগুলো সেট করা (ক্লিকেবল করা হলো)
            inactiveBox.innerHTML = `
                <div onclick="window.showInactivePeriodsDetails(${student.id})" title="Click to view details" style="display:flex; justify-content:space-between; align-items:center; cursor: pointer; transition: 0.2s;">
                    <span style="font-weight:600; color:#e11d48;"><i class="fas fa-user-slash"></i> Inactive From:</span> 
                    <div style="text-align:right;">
                        <span style="color:#be123c; font-weight:700;">${formattedInactiveDate}</span><br>
                        <span style="font-size:11px; color:#f43f5e; font-weight:600;">(Duration: ${dur.join(', ')})</span>
                    </div>
                </div>`;
            inactiveBox.style.cursor = 'pointer'; 
            inactiveBox.style.display = 'block'; // বক্সটি দৃশ্যমান করা
        } else {
            inactiveBox.style.display = 'none'; // Active হলে বক্সটি লুকিয়ে ফেলা
        }
    } else {
        inactiveBox.style.display = 'none'; // কোনো রেকর্ড না থাকলে লুকিয়ে ফেলা
    }
    // 🟢 Inactive Calculation Logic শেষ
    
    // ==========================================
// 🟢 ২-আঙুল দিয়ে জুম এবং প্যান করার স্পেশাল ফাংশন
// ==========================================
window.openPinchZoomImage = function(src, titleName) {
    // ওভারলে (কালো ব্যাকগ্রাউন্ড) তৈরি
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.95); z-index:9999999; display:flex; justify-content:center; align-items:center; overflow:hidden; touch-action:none;';

    // ক্রস বাটন (কেটে দেওয়ার জন্য)
    const closeBtn = document.createElement('div');
    closeBtn.innerHTML = '<i class="fas fa-times"></i>';
    closeBtn.style.cssText = 'position:absolute; top:20px; right:20px; color:white; font-size:22px; cursor:pointer; z-index:10000000; background:rgba(255,255,255,0.2); width:40px; height:40px; border-radius:50%; display:flex; justify-content:center; align-items:center; box-shadow: 0 4px 6px rgba(0,0,0,0.3);';
    closeBtn.onclick = () => document.body.removeChild(overlay);

    // স্টুডেন্টের নাম দেখানোর জন্য
    const titleEl = document.createElement('div');
    titleEl.textContent = titleName;
    titleEl.style.cssText = 'position:absolute; top:28px; left:20px; color:white; font-size:18px; font-weight:900; z-index:10000000; font-family:"Poppins", sans-serif;';

    // আসল ইমেজ
    const img = document.createElement('img');
    img.src = src;
    img.style.cssText = 'max-width:100%; max-height:100%; transform-origin:center center; transition:transform 0.05s ease-out;';

    overlay.appendChild(titleEl);
    overlay.appendChild(closeBtn);
    overlay.appendChild(img);
    document.body.appendChild(overlay);

    // 🟢 ২-আঙুলের জুম এবং প্যান (সরানোর) লজিক
    let scale = 1;
    let panning = false;
    let pointX = 0, pointY = 0;
    let startX = 0, startY = 0;
    let initialDistance = 0;
    let initialScale = 1;

    // যখন স্ক্রিনে আঙুল ছোঁয়ানো হবে
    img.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
            e.preventDefault(); // ডিফল্ট জুম বন্ধ করবে
            // ২ আঙুলের মাঝের দূরত্ব মাপা
            initialDistance = Math.hypot(e.touches[0].pageX - e.touches[1].pageX, e.touches[0].pageY - e.touches[1].pageY);
            initialScale = scale;
        } else if (e.touches.length === 1 && scale > 1) {
            e.preventDefault();
            panning = true;
            startX = e.touches[0].pageX - pointX;
            startY = e.touches[0].pageY - pointY;
        }
    });

    // যখন স্ক্রিনে আঙুল নাড়ানো হবে
    img.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2) {
            e.preventDefault();
            const currentDistance = Math.hypot(e.touches[0].pageX - e.touches[1].pageX, e.touches[0].pageY - e.touches[1].pageY);
            scale = initialScale * (currentDistance / initialDistance);
            scale = Math.min(Math.max(1, scale), 5); // ১ গুণ থেকে ৫ গুণ পর্যন্ত জুম হবে
            img.style.transform = `translate(${pointX}px, ${pointY}px) scale(${scale})`;
        } else if (e.touches.length === 1 && panning && scale > 1) {
            e.preventDefault();
            pointX = e.touches[0].pageX - startX;
            pointY = e.touches[0].pageY - startY;
            img.style.transform = `translate(${pointX}px, ${pointY}px) scale(${scale})`;
        }
    });

    // যখন আঙুল সরিয়ে নেওয়া হবে
    img.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) {
            panning = false;
        }
        if (e.touches.length === 0 && scale <= 1) {
            pointX = 0; pointY = 0;
            img.style.transform = `translate(${pointX}px, ${pointY}px) scale(${scale})`;
        }
    });
};

// ==========================================
// 🟢 স্টুডেন্ট প্রোফাইল ছবির আপডেট লজিক (showStudentDetails ফাংশনের ভেতরে)
// ==========================================

const modalImg = document.getElementById('modalStudentPhoto'); 
const safeName = student.name ? student.name.replace(/'/g, "\\'") : 'Student';

if(student.photo) { 
    modalImg.src = student.photo; 
    modalImg.style.display = 'inline-block'; 
    
    modalImg.style.cursor = 'pointer'; 
    modalImg.title = 'Click to view full image';
    modalImg.onclick = function() { 
        // 🟢 আপনার নতুন ২-ফিঙ্গার জুম ফাংশনটি কল করা হলো
        window.openPinchZoomImage(student.photo, safeName);
    };
} 
else { 
    modalImg.src = 'https://via.placeholder.com/100?text=No+Photo'; 
    modalImg.style.cursor = 'default';
    modalImg.onclick = null; 
}

    const viewSigBtn = document.getElementById('btnViewSignature');
    if (viewSigBtn) {
        viewSigBtn.onclick = function() {
            if (student.student_signature) {
                Swal.fire({
                    title: 'Digital Signature',
                    text: student.name,
                    imageUrl: student.student_signature,
                    imageWidth: 300,
                    imageAlt: 'Signature',
                    confirmButtonText: 'Close',
                    background: '#fff',
                    position: 'center',
                    target: 'body'
                });
            } else {
                Swal.fire({
                    title: 'No Signature Found',
                    text: 'This student has not added a digital signature yet.',
                    icon: 'warning',
                    confirmButtonText: 'Okay',
                    position: 'center',
                    target: 'body'
                });
            }
        };
    }
    
    const historyList = document.getElementById('modalStatusHistory'); 

    // 🟢 NEW: Past Inactive Box (Status History হেডিং এবং লিস্টের ঠিক মাঝখানে)
    let pastInactiveContainer = document.getElementById('modalPastInactiveBox');
    if (!pastInactiveContainer) {
        pastInactiveContainer = document.createElement('div');
        pastInactiveContainer.id = 'modalPastInactiveBox';
        historyList.parentNode.insertBefore(pastInactiveContainer, historyList);
    }
    pastInactiveContainer.innerHTML = getPastInactivePeriodsHtml(student);
    pastInactiveContainer.style.marginBottom = "12px"; // একটু গ্যাপ দেওয়ার জন্য

    historyList.innerHTML = ''; 
    historyList.innerHTML = ''; 
    if (student.status.history && student.status.history.length > 0) { 
        student.status.history.forEach((entry, index) => { 
            const color = entry.status === 'Active' ? 'green' : 'red'; 
            historyList.innerHTML += `
                <li style="display:flex; justify-content:space-between; align-items:center; padding: 5px 0;">
                    <div>
                        <strong style="color:${color};">${entry.status}</strong> on ${new Date(entry.date).toLocaleDateString('en-IN')}<br>
                        <em style="font-size:0.9em;color:var(--text-muted);">Note: ${entry.note || 'No note'}</em>
                    </div>
                    <div style="display:flex; gap: 8px;">
                        <button onclick="editStatusHistory(${student.id}, ${index})" style="background:none; border:none; color:var(--warning); cursor:pointer; font-size:14px;" title="Edit"><i class="fas fa-edit"></i></button>
                        <button onclick="deleteStatusHistory(${student.id}, ${index})" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:14px;" title="Delete"><i class="fas fa-trash"></i></button>
                    </div>
                </li>`; 
        }); 
    } else { 
        historyList.innerHTML = '<li style="padding: 5px 0;">No history found.</li>'; 
    } 
    
    const yearSelect = document.getElementById('detailsFilterYear'); const monthSelect = document.getElementById('detailsFilterMonth'); yearSelect.innerHTML = ''; monthSelect.innerHTML = '';
    const currentYear = new Date().getFullYear(); const joinYear = new Date(student.joining_date).getFullYear();
    for(let y = currentYear; y >= joinYear; y--) { const opt = document.createElement('option'); opt.value = y; opt.text = y; yearSelect.appendChild(opt); }
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    monthNames.forEach((m, idx) => { const opt = document.createElement('option'); opt.value = idx + 1; opt.text = m; if(idx === new Date().getMonth()) opt.selected = true; monthSelect.appendChild(opt); });
    renderStudentDetailsHistory();
    document.getElementById('exportPdfBtn').onclick = () => exportStudentDetailsAsPDF(studentId); 
    renderStudentNotes(studentId);
    renderStudyMaterials(studentId);

    // 🟢 ঠিক এই জায়গাটিতে নতুন কোডটি বসিয়ে দিন:
    if (document.getElementById('teacherPracticeFilter')) {
        document.getElementById('teacherPracticeFilter').innerHTML = '<option value="All">All Subjects</option>';
    }

    renderPracticeLogTeacher(studentId); 
    document.getElementById('studentDetailsModal').style.display = 'flex'; 
}

function renderStudentDetailsHistory() {
    if(!currentlyViewingStudentId) return;
    const student = students.find(s => s.id === currentlyViewingStudentId); if(!student) return;
    
    const selectedYear = parseInt(document.getElementById('detailsFilterYear').value);
    const selectedMonth = parseInt(document.getElementById('detailsFilterMonth').value);
    
    const presentList = document.getElementById('modalPresentList'), absentList = document.getElementById('modalAbsentList'); 
    presentList.innerHTML = absentList.innerHTML = ''; 
    
    Object.keys(attendance).sort().reverse().forEach(date => { 
        const d = new Date(date);
        if(d.getFullYear() === selectedYear && (d.getMonth() + 1) === selectedMonth) {
            const entry = attendance[date]?.[student.id];
            if(entry) {
                const dayName = d.toLocaleDateString('en-IN', { weekday: 'short' });
                let timeStr = ''; let status = entry; let instStr = '';
                if(typeof entry === 'object' && entry !== null) {
                    status = entry.status;
                    if(entry.time) { timeStr = ` <span style="color:var(--text-muted);">(${formatTime12H(entry.time)})</span>`; }
                    if(entry.instrument) { instStr = ` <span style="font-size:10px; color:#0ea5e9; font-weight:600;">[${entry.instrument}]</span>`; }
                }
                const formattedDate = `${d.toLocaleDateString('en-IN')} (${dayName})${timeStr}${instStr}`;
                if (status === 'present') { presentList.innerHTML += `<li style="padding:2px 0; border-bottom:1px solid #f9f9f9;">${formattedDate}</li>`; } 
                else if (status === 'absent') { absentList.innerHTML += `<li style="padding:2px 0; border-bottom:1px solid #f9f9f9;">${formattedDate}</li>`; }
            }
        }
    }); 
    
    if(!presentList.innerHTML) presentList.innerHTML = '<li>No records found</li>'; 
    if(!absentList.innerHTML) absentList.innerHTML = '<li>No records found</li>'; 
    
    const paidList = document.getElementById('modalPaidList'); 
    paidList.innerHTML = ''; 

    for (let i = 1; i <= 12; i++) {
        const monthNum = i.toString().padStart(2, '0');
        const monthStr = `${selectedYear}-${monthNum}`;
        const monthName = new Date(selectedYear, i - 1).toLocaleString('default', { month: 'short' });
        
        let content = '';
        let style = 'padding: 8px 0; border-bottom: 1px solid #eee; font-size: 12px; display: flex; justify-content: space-between; align-items: flex-start;';

        if(wasStudentActiveDuringMonth(student, monthStr)) {
             const feeRecord = fees[monthStr]?.[student.id]; 
             
             if (feeRecord?.status === 'paid') { 
                 let modeInfo = feeRecord.mode ? ` <span style="color:#666; font-size:11px;">(${feeRecord.mode})</span>` : '';
                 
                 let txnDisplay = '';
                 if(feeRecord.transactionId) {
                     txnDisplay = `<div style="font-size:10px; color:#4f46e5; margin-top:2px;">Txn: ${feeRecord.transactionId}</div>`;
                 }

                 content = `
                    <div style="flex:1;">
                        <strong>${monthName}:</strong> <span style="color:var(--success);">Paid ₹${feeRecord.amount}</span>${modeInfo}
                        ${txnDisplay}
                    </div>
                    <div style="font-size:10px; color:gray; text-align:right;">
                        ${new Date(feeRecord.date).toLocaleDateString('en-IN')}
                    </div>
                 `;
             } 
             else if (isMonthDue(monthStr)) { 
                 content = `<span><strong>${monthName}:</strong> <span style="color:var(--danger); font-weight:bold;">Due</span></span>`;
                 style += ' background-color: rgba(239, 68, 68, 0.05);'; 
             }
             else { 
                 const today = new Date();
                 const checkDate = new Date(selectedYear, i, 0);
                 if (checkDate > today) {
                     content = `<span style="color:gray;">${monthName}: Upcoming</span>`;
                 } else {
                     content = `<span>${monthName}: Pending/Not Due</span>`;
                 }
             }
        } else {
             content = `<span style="color:#ccc;">${monthName}: Inactive</span>`;
        }

        paidList.innerHTML += `<li style="${style}">${content}</li>`;
    }
}
        
function resetApp() { 
    Swal.fire({ title: 'Are you sure?', text: "This will permanently delete ALL data!", icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'Yes, Reset Everything!' }).then(async (result) => { 
        if (result.isConfirmed) { await dbClear(); localStorage.clear(); Swal.fire('Deleted!', 'Application has been reset. Reloading...', 'success').then(() => { window.location.reload(); }); } 
    }) 
}

function closeModal(modalId) { document.getElementById(modalId).style.display = 'none'; }

async function exportToExcel() {
    const studentData = students.map(s => ({
        ID: s.serial_no,
        Name: s.name,
        Class: s.class,
        Fee: s.fee_amount,
        Phone: s.phone,
        Guardian: s.guardian,
        Status: isStudentCurrentlyActive(s) ? 'Active' : 'Inactive',
        JoiningDate: s.joining_date
    }));

    const feeData = [];
    Object.keys(fees).forEach(month => {
        Object.keys(fees[month]).forEach(studentId => {
            const s = students.find(st => st.id == studentId);
            if (s) {
                const rec = fees[month][studentId];
                feeData.push({
                    Month: month,
                    StudentName: s.name,
                    Amount: rec.amount,
                    Date: rec.date,
                    Mode: rec.mode,
                    TxnID: rec.transactionId || ''
                });
            }
        });
    });

    const attendData = [];
    Object.keys(attendance).forEach(date => {
        Object.keys(attendance[date]).forEach(studentId => {
            const s = students.find(st => st.id == studentId);
            if (s) {
                const entry = attendance[date][studentId];
                const status = (typeof entry === 'object') ? entry.status : entry;
                const note = (typeof entry === 'object') ? entry.note : '';
                attendData.push({
                    Date: date,
                    StudentName: s.name,
                    Status: status,
                    ProgressNote: note 
                });
            }
        });
    });

    const wb = XLSX.utils.book_new();
    
    const wsStudents = XLSX.utils.json_to_sheet(studentData);
    XLSX.utils.book_append_sheet(wb, wsStudents, "Students List");

    const wsFees = XLSX.utils.json_to_sheet(feeData);
    XLSX.utils.book_append_sheet(wb, wsFees, "Fee Records");

    const wsAttend = XLSX.utils.json_to_sheet(attendData);
    XLSX.utils.book_append_sheet(wb, wsAttend, "Attendance & Notes");

    const fileName = `MusicClass_Data_${new Date().toISOString().split('T')[0]}.xlsx`;

    try {
        if (window.showSaveFilePicker) {
            const handle = await window.showSaveFilePicker({
                suggestedName: fileName,
                types: [{
                    description: 'Excel File',
                    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
                }],
            });
            const writable = await handle.createWritable();
            const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
            await writable.write(wbout);
            await writable.close();
            Swal.fire('Success', 'Excel file exported successfully!', 'success');
        } else {
            XLSX.writeFile(wb, fileName);
            Swal.fire('Success', 'File downloaded successfully to your Downloads folder.', 'success');
        }
    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error(err);
            XLSX.writeFile(wb, fileName);
        }
    }
}

function renderStudentNotes(studentId) {
    const listContainer = document.getElementById('modalNotesList');
    listContainer.innerHTML = '';
    
    let allNotes = [];
    
    Object.keys(attendance).forEach(date => {
        const entry = attendance[date][studentId];
        if (entry && typeof entry === 'object' && entry.note && entry.note.trim() !== "") {
            allNotes.push({
                date: date,
                note: entry.note,
                status: entry.status
            });
        }
    });

    allNotes.sort((a, b) => new Date(b.date) - new Date(a.date));

    if (allNotes.length === 0) {
        listContainer.innerHTML = '<li style="padding: 10px; text-align: center; color: var(--text-muted); font-size: 12px;">No notes found.</li>';
        return;
    }

    allNotes.forEach(item => {
        const d = new Date(item.date);
        const dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
        
        const li = document.createElement('li');
        li.style.cssText = "padding: 8px 10px; border-bottom: 1px solid var(--border-color); font-size: 12px;";
        
        li.innerHTML = `
            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="font-weight:bold; color:var(--primary); font-size: 13px;">${dateStr}</span>
            </div>
            <div style="color:var(--text-main); line-height:1.5;">${item.note}</div>
        `;
        listContainer.appendChild(li);
    });
}

function filterStudentNotes() {
    const input = document.getElementById('noteSearchInput');
    const filter = input.value.toUpperCase();
    const ul = document.getElementById('modalNotesList');
    const li = ul.getElementsByTagName('li');

    for (let i = 0; i < li.length; i++) {
        const textValue = li[i].textContent || li[i].innerText;
        if (textValue.toUpperCase().indexOf(filter) > -1) {
            li[i].style.display = "";
        } else {
            li[i].style.display = "none";
        }
    }
}

function addWatermarkAndSignatureToPdf(doc) {
    const pageCount = doc.getNumberOfPages();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);

        if (instituteLogo) {
            doc.saveGraphicsState();
            doc.setGState(new doc.GState({ opacity: 0.1 })); 
            const imgDim = 80; 
            doc.addImage(instituteLogo, 'JPEG', (pageWidth - imgDim) / 2, (pageHeight - imgDim) / 2, imgDim, imgDim);
            doc.restoreGraphicsState();
        }

        const footerY = pageHeight - 20;

        doc.setFontSize(8);
        doc.setTextColor(100);
        doc.setFont("helvetica", "normal");
        doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, footerY + 10, { align: 'center' });

        const dateStr = new Date().toLocaleDateString('en-IN');
        doc.text(`Generated: ${dateStr}`, 15, footerY + 10);

        if (authorizedSignature) {
            doc.addImage(authorizedSignature, 'PNG', pageWidth - 50, footerY - 10, 35, 12);
            doc.text("Authorized Signature", pageWidth - 15, footerY + 5, { align: "right" });
        }
    }
}

function sendNoteAction(type, studentId, note, rawDate) {
    const student = students.find(s => s.id === studentId);
    if (!student) {
        Swal.fire('Error', 'Student not found!', 'error');
        return;
    }

    const dateObj = new Date(rawDate);
    const dateStr = dateObj.toLocaleDateString('en-IN');

    const subject = student.class ? student.class : 'Music';

    const msgBody = `Dear ${student.name},\n\n` +
                    `Here is the note for today's ${subject} class (${dateStr}):\n\n` +
                    `"${note}"\n\n` +
                    `Regards,\n` +
                    `Srikanta Banerjee\n` +
                    `(Guitar, Bass Guitar, Piano, Keyboard, Violin, Mandolin Classes)`;
    
    // ... ওপরের msgBody তৈরির কোড ঠিক থাকবে ...

    // 🟢 মাস্টার ফাংশন কল করা হলো (এতে দুটি নম্বর থাকলে পপআপ আসবে)
    window.choosePhoneAndSend(student, type, msgBody);
}

function calculateAge(dob) {
    if(!dob) return "";
    const birthDate = new Date(dob);
    const today = new Date();

    let years = today.getFullYear() - birthDate.getFullYear();
    let months = today.getMonth() - birthDate.getMonth();
    let days = today.getDate() - birthDate.getDate();

    if (days < 0) {
        months--;
        const lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
        days += lastMonth.getDate();
    }
    
    if (months < 0) {
        years--;
        months += 12;
    }

    return `${years} Yrs, ${months} Mths, ${days} Days`;
}

function showAttendanceList(type) {
    const date = document.getElementById('attendanceDate').value;
    if (!date) return;

    let list = [];
    let title = '';
    
    // হিস্ট্রি স্ট্যাটাস চেক করে শুধু অ্যাক্টিভ স্টুডেন্টদের বের করা
    const activeStudents = students.filter(s => isStudentCurrentlyActive(s, date));

    if (type === 'total') {
        list = activeStudents;
        title = `Total Active Students`;
    } else if (type === 'present') {
        list = activeStudents.filter(s => {
            const entry = attendance[date]?.[s.id];
            const status = (typeof entry === 'object' && entry !== null) ? entry.status : entry;
            return status === 'present';
        });
        title = `Present Students (${new Date(date).toLocaleDateString('en-IN')})`;
    } else if (type === 'absent') {
        list = activeStudents.filter(s => {
            const entry = attendance[date]?.[s.id];
            const status = (typeof entry === 'object' && entry !== null) ? entry.status : entry;
            return status === 'absent';
        });
        title = `Absent Students (${new Date(date).toLocaleDateString('en-IN')})`;
    }

    // 🟢 Time-based Sorting Logic (সবার শেষে মার্ক করা স্টুডেন্ট সবার ওপরে থাকবে)
    if (type === 'present' || type === 'absent') {
        list.sort((a, b) => {
            const entryA = attendance[date]?.[a.id];
            const entryB = attendance[date]?.[b.id];

            const markedA = (typeof entryA === 'object' && entryA !== null && entryA.markedAt) ? Number(entryA.markedAt) : 0;
            const markedB = (typeof entryB === 'object' && entryB !== null && entryB.markedAt) ? Number(entryB.markedAt) : 0;
            if (markedB !== markedA) return markedB - markedA;

            const timeA = (typeof entryA === 'object' && entryA !== null && entryA.time) ? entryA.time : "00:00";
            const timeB = (typeof entryB === 'object' && entryB !== null && entryB.time) ? entryB.time : "00:00";
            if (timeB > timeA) return 1;
            if (timeB < timeA) return -1;
            return 0;
        });
    } {
        list.sort((a, b) => {
            const entryA = attendance[date]?.[a.id];
            const entryB = attendance[date]?.[b.id];
            
            // দুজনের মার্ক করার টাইম বের করা হচ্ছে
            const timeA = (typeof entryA === 'object' && entryA !== null && entryA.time) ? entryA.time : "00:00";
            const timeB = (typeof entryB === 'object' && entryB !== null && entryB.time) ? entryB.time : "00:00";
            
            // টাইম অনুযায়ী সাজানো (Descending order: Latest first)
            if (timeB > timeA) return 1;
            if (timeB < timeA) return -1;
            return 0;
        });
    }

    document.getElementById('classStudentsTitle').textContent = title;
    const tableBody = document.querySelector('#classStudentsTable tbody');
    const tableHead = document.querySelector('#classStudentsTable thead tr');

    tableHead.innerHTML = '<th>ID</th><th>Student</th><th>Contact</th>';
    tableBody.innerHTML = '';

    if(list.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">No students found.</td></tr>';
    } else {
        list.forEach(s => {
            tableBody.innerHTML += `<tr><td>${s.serial_no}</td><td>${getStudentHtml(s)}</td><td>${getAllContactButtons(s)}</td></tr>`;
        });
    }
    
    document.getElementById('classStudentsModal').style.display = 'flex';
}

// ==========================================
// NEW FEATURES FOR INDEX 17 (BULK MSG & QR)
// ==========================================

function openBulkMessageModal() {
    document.getElementById('bulkMsgFilter').value = 'All';
    document.getElementById('bulkMsgText').value = '';
    if (document.getElementById('bulkMsgDate')) {
        document.getElementById('bulkMsgDate').value = '';
    }
    if (document.getElementById('bulkDateInfo')) {
        document.getElementById('bulkDateInfo').style.display = 'none';
    }
    document.getElementById('waBulkList').style.display = 'none';
    document.getElementById('bulkMsgModal').style.display = 'flex';
}
// 🟢 তারিখ সিলেক্ট করলে অটোমেটিক ওই দিনের ব্যাচ, স্টুডেন্ট সংখ্যা ও ক্লিক করলে ছবি-সহ লিস্ট দেখানো
window.onBulkDateChange = function() {
    const dateInput = document.getElementById('bulkMsgDate');
    const filterEl = document.getElementById('bulkMsgFilter');
    const infoEl = document.getElementById('bulkDateInfo');
    if (!dateInput || !filterEl || !infoEl) return;

    const dateVal = dateInput.value;
    if (!dateVal) {
        infoEl.style.display = 'none';
        infoEl.onclick = null;
        return;
    }

    const [y, m, d] = dateVal.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = days[dt.getDay()];
    const formattedDate = dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    // Select Target Batch ড্রপডাউনে অটোমেটিক ওই বার সিলেক্ট করা
    const matchedOpt = Array.from(filterEl.options).find(
        opt => opt.value.trim().toLowerCase() === dayName.toLowerCase()
    );
    if (matchedOpt) {
        filterEl.value = matchedOpt.value;
    }

    // ওই দিন কতজন Active Student আছে তা গোনা
    const count = students.filter(s => {
        const isActive = typeof isStudentCurrentlyActive === 'function' ? isStudentCurrentlyActive(s) : true;
        return isActive && (s.class_day || '').trim().toLowerCase() === dayName.toLowerCase();
    }).length;

    // তথ্য দেখানো এবং ক্লিকেবল করা
    infoEl.style.display = 'block';
    if (count > 0) {
        infoEl.style.background = 'rgba(16, 185, 129, 0.14)';
        infoEl.style.color = '#10b981';
        infoEl.style.cursor = 'pointer';
        infoEl.style.border = '1px solid rgba(16, 185, 129, 0.35)';
        infoEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span><i class="fas fa-check-circle"></i> ${formattedDate} (${dayName}) — ${count} জন Active Student সিলেক্ট হয়েছে</span>
                <span style="font-size:11px; background:#10b981; color:#fff; padding:2px 7px; border-radius:12px; flex-shrink:0;">View <i class="fas fa-eye"></i></span>
            </div>`;
        infoEl.onclick = function() {
            if (typeof window.openDayStudentsPhotoPopup === 'function') {
                window.openDayStudentsPhotoPopup(dayName);
            }
        };
    } else {
        infoEl.style.background = 'rgba(239, 68, 68, 0.14)';
        infoEl.style.color = '#ef4444';
        infoEl.style.cursor = 'default';
        infoEl.style.border = '1px solid rgba(239, 68, 68, 0.35)';
        infoEl.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${formattedDate} (${dayName}) — এই দিনে কোনো Active Student নেই`;
        infoEl.onclick = null;
    }

    const waList = document.getElementById('waBulkList');
    if (waList) waList.style.display = 'none';
};

// 🟢 Date ক্লিয়ার করার বাটন
window.clearBulkDate = function() {
    const dateInput = document.getElementById('bulkMsgDate');
    const filterEl = document.getElementById('bulkMsgFilter');
    const infoEl = document.getElementById('bulkDateInfo');
    if (dateInput) dateInput.value = '';
    if (filterEl) filterEl.value = 'All';
    if (infoEl) infoEl.style.display = 'none';
};

// 🟢 ম্যানুয়ালি ব্যাচ বদলালে Date ক্লিয়ার করা
window.onBulkBatchManualChange = function() {
    const dateInput = document.getElementById('bulkMsgDate');
    const infoEl = document.getElementById('bulkDateInfo');
    if (dateInput) dateInput.value = '';
    if (infoEl) infoEl.style.display = 'none';
};
window.markBulkWaSent = function(el) {
    el.style.background = '#475569';
    el.style.opacity = '0.9';
    const badge = el.querySelector('.wa-status-badge');
    if (badge) {
        badge.style.background = 'rgba(74, 222, 128, 0.2)';
        badge.style.color = '#4ade80';
        badge.innerHTML = `<i class="fas fa-check-circle"></i> Sent`;
    }
};

function sendBulkMsg(type) {
    const filter = document.getElementById('bulkMsgFilter').value;
    const text = document.getElementById('bulkMsgText').value.trim();
    if (!text) {
        Swal.fire('Error', 'Message cannot be empty', 'error');
        return;
    }

    let targetStudents = students.filter(s => isStudentCurrentlyActive(s));
    if (filter !== 'All') {
        targetStudents = targetStudents.filter(s => s.class_day === filter);
    }

    if (targetStudents.length === 0) {
        Swal.fire('Info', 'No active students found for this batch.', 'info');
        return;
    }

    if (type === 'sms') {
        let phoneList = [];
        targetStudents.forEach(s => {
            const p1 = (s.phone || '').trim();
            const p2 = (s.altPhone || '').trim();
            if (p1) phoneList.push(p1);
            if (p2 && p2 !== p1) phoneList.push(p2);
        });

        let phones = phoneList.join(',');
        if (phones) {
            window.open(`sms:${phones}?body=${encodeURIComponent(text)}`, '_self');
        } else {
            Swal.fire('Error', 'No valid phone numbers found.', 'error');
        }
    } else if (type === 'wa') {
        const waList = document.getElementById('waBulkList');
        let listHtml = '<h4 style="margin:0 0 10px 0; font-size:14px; color:var(--text-muted);">Click below to send WhatsApp messages:</h4>';
        let addedCount = 0;

        const escapeHtml = str => String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');

        targetStudents.forEach(s => {
            const p1 = (s.phone || '').trim();
            const p2 = (s.altPhone || '').trim();
            const numbers = [];

            if (p1 && p2 && p1 !== p2) {
                numbers.push({ phone: p1, label: `${s.name} (Primary)` });
                numbers.push({ phone: p2, label: `${s.name} (Alt)` });
            } else if (p1) {
                numbers.push({ phone: p1, label: s.name });
            } else if (p2) {
                numbers.push({ phone: p2, label: `${s.name} (Alt)` });
            }

            const initialLetter = escapeHtml((s.name || '?').trim().charAt(0).toUpperCase());
            const safeName = escapeHtml(s.name || 'Student');
            const avatarHtml = s.photo
                ? `<img src="${escapeHtml(s.photo)}" alt="${safeName}" style="width:36px; height:36px; border-radius:50%; object-fit:cover; border:2px solid #ffffff; flex-shrink:0; background:#ffffff;" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"><div style="width:36px; height:36px; border-radius:50%; background:rgba(255,255,255,0.25); border:2px solid #ffffff; color:#ffffff; display:none; align-items:center; justify-content:center; font-weight:800; font-size:15px; flex-shrink:0;">${initialLetter}</div>`
                : `<div style="width:36px; height:36px; border-radius:50%; background:rgba(255,255,255,0.25); border:2px solid #ffffff; color:#ffffff; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:15px; flex-shrink:0;">${initialLetter}</div>`;

            numbers.forEach(item => {
                let cleanPhone = item.phone.replace(/[^0-9]/g, '');
                if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
                if (!cleanPhone) return;

                const link = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
                const safeLabel = escapeHtml(item.label);

                listHtml += `
                    <div style="margin-bottom:8px; width:100%; box-sizing:border-box;">
                        <a href="${link}" target="_blank" onclick="window.markBulkWaSent(this)" class="btn-whatsapp" style="text-decoration:none; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 12px; width:100%; max-width:100%; margin:0; border-radius:10px; font-size:14px; font-weight:700; color:#ffffff; background:#25D366; box-sizing:border-box; overflow:hidden; transition:0.2s;">
                            <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1; text-align:left;">
                                ${avatarHtml}
                                <span style="color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:14px;">${safeLabel}</span>
                            </div>
                            <span class="wa-status-badge" style="display:inline-flex; align-items:center; gap:4px; background:rgba(255,255,255,0.22); color:#ffffff; padding:4px 10px; border-radius:20px; font-size:12px; font-weight:700; flex-shrink:0;">
                                <i class="fab fa-whatsapp"></i> Send
                            </span>
                        </a>
                    </div>`;
                addedCount++;
            });
        });

        if (addedCount === 0) {
            listHtml += '<p style="color:var(--danger); font-size:13px;">No valid phone numbers found.</p>';
        }
        waList.innerHTML = listHtml;
        waList.style.display = 'block';
    }
}

function shareQRCode(studentId) {
    const student = students.find(s => s.id === studentId);
    if(!student) return;
    
    // Generate Web Link
    const baseUrl = window.location.origin + window.location.pathname;
    const qrText = `${baseUrl}?student=${student.id}&manager=${DOC_ID}`;
    
    // Generate QR Image
    const qr = new QRious({ value: qrText, size: 250, level: 'H' });
    const qrImg = qr.toDataURL();
    
    // WhatsApp Logic
    let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
    if (cleanPhone && cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
    
    // 🟢 🔗 ইমোজি সরিয়ে লিংকটি একদম পরিষ্কার লাইনে দেওয়া হয়েছে
    const waMsg = `Hello ${student.name},\n\nHere is your Digital ID Card link for Music Classes. Click the link below to view your profile, attendance, and fees:\n\n${qrText}\n\nRegards,\nSrikanta Banerjee`;
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMsg)}`;

    // Global helper functions for buttons
    window.tempDownloadQR = function() {
        const link = document.createElement('a');
        link.download = `QR_${student.name}.png`;
        link.href = qrImg;
        link.click();
    };

    window.tempShareQRImage = async function() {
        try {
            const blob = await (await fetch(qrImg)).blob();
            const file = new File([blob], `QR_${student.name}.png`, { type: blob.type });
            if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'Student QR Code',
                    text: `Digital ID QR Code for ${student.name}`,
                    files: [file]
                });
            } else {
                Swal.fire('Oops', 'Direct image sharing is not supported on this browser. Please use the Download button instead.', 'info');
            }
        } catch(e) { console.log(e); }
    };

    Swal.fire({
        title: `${student.name}'s ID`,
        imageUrl: qrImg,
        imageWidth: 180,
        imageHeight: 180,
        imageAlt: 'QR Code',
        html: `
            <p style="font-size:13px; color:gray; margin-bottom: 15px;">Share this profile link or QR code with the student.</p>
            
            <div style="display: flex; flex-direction: column; gap: 10px; align-items: center;">
                ${cleanPhone ? `<a href="${waUrl}" target="_blank" style="background:#25D366; color:white; padding:12px 15px; border-radius:8px; text-decoration:none; font-size:14px; width: 95%; font-weight:bold; box-shadow: 0 4px 6px rgba(37, 211, 102, 0.3); box-sizing:border-box;">
                    <i class="fab fa-whatsapp" style="font-size:16px;"></i> Send Link to WhatsApp
                </a>` : `<p style="color:red; font-size:12px; margin:0; font-weight:bold;">Student phone number is missing!</p>`}
                
                <div style="display:flex; gap:8px; width: 95%; justify-content: center; box-sizing:border-box;">
                    <button onclick="tempShareQRImage()" style="flex:1; background:#3b82f6; color:white; border:none; padding:10px 2px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:13px; white-space: nowrap;">
                        <i class="fas fa-share-alt"></i> Share Image
                    </button>
                    <button onclick="tempDownloadQR()" style="flex:1; background:#10b981; color:white; border:none; padding:10px 2px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:13px; white-space: nowrap;">
                        <i class="fas fa-download"></i> Download
                    </button>
                </div>
            </div>
        `,
        showConfirmButton: false,
        showCancelButton: true,
        cancelButtonText: 'Close Window',
        cancelButtonColor: '#ef4444'
    });
}

function startQRScanner() {
    document.getElementById('qrScannerModal').style.display = 'flex';
    if(!html5QrcodeScanner) {
        html5QrcodeScanner = new Html5QrcodeScanner("qr-reader-box", { fps: 10, qrbox: 250 });
        html5QrcodeScanner.render(onScanSuccess, onScanError);
    }
}

function closeQRScanner() {
    document.getElementById('qrScannerModal').style.display = 'none';
    if(html5QrcodeScanner) {
        html5QrcodeScanner.clear().then(() => {
            html5QrcodeScanner = null;
        }).catch(error => {
            console.error("Failed to clear scanner", error);
        });
    }
}

async function onScanSuccess(decodedText, decodedResult) {
    let studentId = null;
    
    if(decodedText.includes("student=")) {
        try {
            const url = new URL(decodedText);
            studentId = parseInt(url.searchParams.get("student"));
        } catch(e) {}
    } 
    else if(decodedText.includes("[APP_ID:")) {
        const match = decodedText.match(/\[APP_ID:(\d+)\]/);
        if(match && match[1]) studentId = parseInt(match[1]);
    }

    if(studentId) {
        const student = students.find(s => s.id === studentId);
        if(student) {
            closeQRScanner();
            
            await markAttendance(studentId, 'present');
            
            Swal.fire({
                toast: true, position: 'top-end',
                icon: 'success', title: `${student.name} Marked Present!`,
                showConfirmButton: false, timer: 2500
            });
        } else {
            Swal.fire({ toast: true, position: 'top', icon: 'error', title: 'Student not found.', showConfirmButton: false, timer: 2000 });
        }
    } else {
         Swal.fire({ toast: true, position: 'bottom', icon: 'warning', title: 'Invalid QR Code.', showConfirmButton: false, timer: 1500 });
    }
}

function onScanError(errorMessage) {
    // Ignore minor scan errors
}
 // --- এখান থেকে Study Material এর JavaScript শুরু ---

async function openAddMaterialModal(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    const { value: formValues } = await Swal.fire({
        title: 'Add Study Material',
        html: `
            <input id="swal-mat-title" class="swal2-input" placeholder="Title (e.g. C Major Scale)" style="width: 85%;">
            <select id="swal-mat-type" class="swal2-select" style="width: 85%; margin-top: 10px;">
                <option value="video">🎬 Video Lesson </option>
                <option value="pdf">📄 PDF / Notation</option>
                <option value="audio">🎵 Audio Loop / Track </option>
            </select>
            <input id="swal-mat-link" class="swal2-input" placeholder="Paste Link Here" style="width: 85%; margin-top: 10px;">
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Save Material',
        cancelButtonColor: '#ef4444',
        preConfirm: () => {
            return {
                title: document.getElementById('swal-mat-title').value.trim(),
                type: document.getElementById('swal-mat-type').value,
                link: document.getElementById('swal-mat-link').value.trim()
            }
        }
    });

    if (formValues && formValues.title && formValues.link) {
        if (!student.study_materials) student.study_materials = [];
        
        student.study_materials.push({
            id: Date.now(),
            title: formValues.title,
            type: formValues.type,
            link: formValues.link,
            date: new Date().toISOString().split('T')[0]
        });

        // ১. ডেটাবেসের জন্য অপেক্ষা না করে সাথে সাথে UI আপডেট করে দিন (সুপার ফাস্ট হবে)
        renderStudyMaterials(studentId);
        
        // ২. চট করে একটি সাকসেস মেসেজ (Toast) দেখিয়ে দিন
        const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
        Toast.fire({ icon: 'success', title: 'Material added instantly!' });

        // ৩. ব্যাকগ্রাউন্ডে নীরবে ফায়ারবেসে সেভ হতে দিন (await সরিয়ে দেওয়া হলো)
        db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(studentId)).update({
            study_materials: student.study_materials
        }).catch(e => console.log("Will sync to Firebase automatically."));

    } else if (formValues) {
        Swal.fire('Error', 'Title and Link are required.', 'error');
    }
}

function renderStudyMaterials(studentId) {
    const student = students.find(s => s.id === studentId);
    const listContainer = document.getElementById('modalStudyMaterialsList');
    if (!listContainer || !student) return;

    listContainer.innerHTML = '';
    
    if (!student.study_materials || student.study_materials.length === 0) {
        listContainer.innerHTML = '<li style="padding: 10px; text-align: center; color: var(--text-muted); font-size: 12px;">No materials shared yet.</li>';
        return;
    }

    student.study_materials.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(mat => {
        let icon = mat.type === 'video' ? '<i class="fab fa-youtube" style="color:red;"></i>' : 
                   mat.type === 'pdf' ? '<i class="fas fa-file-pdf" style="color:red;"></i>' : 
                   '<i class="fas fa-music" style="color:blue;"></i>';

        listContainer.innerHTML += `
            <li style="padding: 8px 10px; border-bottom: 1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:13px; color:var(--text-main);">
                    ${icon} <strong style="margin-left:5px;">${mat.title}</strong><br>
                    <span style="font-size:10px; color:var(--text-muted);">${new Date(mat.date).toLocaleDateString('en-IN')}</span>
                </div>
                <div>
                    <a href="${mat.link}" target="_blank" class="btn-info" style="padding:4px 8px; font-size:10px; text-decoration:none; border-radius: 4px;"><i class="fas fa-eye"></i> View</a>
                    <button class="btn-danger" onclick="deleteStudyMaterial(${studentId}, ${mat.id})" style="padding:4px 8px; font-size:10px; margin-left:5px; border-radius: 4px; border:none; cursor:pointer;"><i class="fas fa-trash"></i></button>
                </div>
            </li>
        `;
    });
}

async function deleteStudyMaterial(studentId, matId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    Swal.fire({
        title: 'Delete Material?',
        text: "Are you sure you want to remove this?",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'Yes, delete it'
    }).then(async (result) => {
        if (result.isConfirmed) {
            student.study_materials = student.study_materials.filter(m => m.id !== matId);
            await db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(studentId)).update({
                study_materials: student.study_materials
            });
            renderStudyMaterials(studentId);
            Swal.fire('Deleted!', 'Material has been removed.', 'success');
        }
    });
}
// --- Study Material এর JavaScript শেষ ---
// 🟢 Save Personal Notice
async function savePersonalNotice() {
    const text = document.getElementById('personalNoticeInput').value.trim();
    if (!text) { Swal.fire('Error', 'Write a notice first!', 'error'); return; }

    const studentIndex = students.findIndex(s => s.id === currentlyViewingStudentId);
    if(studentIndex !== -1) {
        students[studentIndex].personal_notice = text; // নোটিশ স্টুডেন্টের ডেটায় সেভ করা হলো
        
        await db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(currentlyViewingStudentId)).update({ 
            personal_notice: text 
        });
        
        Swal.fire('Saved', 'Notice added successfully', 'success');
        showStudentDetails(currentlyViewingStudentId); // পেজ রিফ্রেশ
    }
}

// 🟢 Delete Personal Notice
async function deletePersonalNotice() {
    const studentIndex = students.findIndex(s => s.id === currentlyViewingStudentId);
    if(studentIndex !== -1) {
        students[studentIndex].personal_notice = ""; // নোটিশ ক্লিয়ার করা হলো
        
        await db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(currentlyViewingStudentId)).update({ 
            personal_notice: "" 
        });
        
        document.getElementById('personalNoticeInput').value = '';
        Swal.fire('Deleted', 'Notice removed', 'success');
        showStudentDetails(currentlyViewingStudentId);
    }
}

// ==========================================
// GLOBAL MATERIAL LIBRARY LOGIC
// ==========================================

async function saveGlobalMaterial() {
    const title = document.getElementById('libMatTitle').value.trim();
    const category = document.getElementById('libMatCategory').value;
    const type = document.getElementById('libMatType').value;
    const link = document.getElementById('libMatLink').value.trim();

    if (!title || !link) {
        Swal.fire('Error', 'Title and Link are required!', 'error');
        return;
    }

    const newMaterial = {
        id: Date.now(),
        title: title,
        category: category,
        type: type,
        link: link,
        date: new Date().toISOString().split('T')[0]
    };

    globalMaterials.push(newMaterial);
    
    // UI সাথে সাথে আপডেট হবে
    document.getElementById('libMatTitle').value = '';
    document.getElementById('libMatLink').value = '';
    renderGlobalMaterials();
    
    const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
    Toast.fire({ icon: 'success', title: 'Saved to Library' });

    // ব্যাকগ্রাউন্ডে সেভ হবে
    saveData().catch(e => console.log("Background sync pending"));
}

// 🟢 Global Material Library - Lazy Loading Variables
let currentFilteredMaterials = [];
let currentLibDisplayCount = 0;
const LIB_ITEMS_PER_PAGE = 10; // একবারে ১০টি করে মেটেরিয়াল লোড হবে

function renderGlobalMaterials() {
    // ট্যাব ওপেন হলে বাই-ডিফল্ট সব ফিল্টার রিসেট করে সব ডাটা দেখাবে
    document.getElementById('searchLibrary').value = '';
    document.getElementById('filterLibCategory').value = 'All';
    document.getElementById('filterLibType').value = 'All';
    filterLibrary();
}

function filterLibrary() {
    const searchText = document.getElementById('searchLibrary').value.toLowerCase();
    const filterCat = document.getElementById('filterLibCategory').value;
    const filterType = document.getElementById('filterLibType').value;
    
    const container = document.getElementById('globalLibraryList');
    container.innerHTML = '';
    currentLibDisplayCount = 0; // স্ক্রল কাউন্ট রিসেট

    // Search এবং Filter অনুযায়ী ডাটা ফিল্টার করা
    currentFilteredMaterials = globalMaterials.filter(mat => {
        const matchText = mat.title.toLowerCase().includes(searchText) || 
                          mat.category.toLowerCase().includes(searchText) ||
                          mat.type.toLowerCase().includes(searchText);
                          
        const matchCat = filterCat === 'All' || mat.category === filterCat;
        const matchType = filterType === 'All' || mat.type === filterType;
        
        return matchText && matchCat && matchType;
    });

    if (currentFilteredMaterials.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:var(--text-muted); font-size:13px; padding: 20px;">No materials found matching your search.</p>';
        return;
    }

    // লেটেস্ট অ্যাড করা মেটেরিয়াল ওপরে দেখাবে
    currentFilteredMaterials.sort((a, b) => b.id - a.id);

    // প্রথম ১০টি মেটেরিয়াল লোড করা
    loadMoreLibraryItems();
}

function loadMoreLibraryItems() {
    const container = document.getElementById('globalLibraryList');
    
    // লিস্ট থেকে পরের ১০টি মেটেরিয়াল বের করা
    const nextBatch = currentFilteredMaterials.slice(currentLibDisplayCount, currentLibDisplayCount + LIB_ITEMS_PER_PAGE);
    
    if (nextBatch.length === 0) return; // আর কিছু লোড করার নেই

    nextBatch.forEach(mat => {
        let icon = mat.type === 'video' ? '<i class="fab fa-youtube" style="color:#ef4444;"></i>' : 
                   mat.type === 'pdf' ? '<i class="fas fa-file-pdf" style="color:#ef4444;"></i>' : 
                   '<i class="fas fa-music" style="color:#3b82f6;"></i>';
                   
        const div = document.createElement('div');
        div.style.cssText = 'background: var(--bg-card); padding: 15px; border-radius: 12px; border-left: 4px solid var(--info); box-shadow: var(--shadow); display:flex; flex-direction:column; gap:10px; flex-shrink: 0; animation: fadeIn 0.4s ease;';
        
        div.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span style="font-size:10px; background:var(--bg-input); padding:2px 8px; border-radius:4px; color:var(--text-muted); font-weight:600; text-transform:uppercase;">${mat.category}</span>
                    <span style="font-size:10px; background:var(--bg-input); padding:2px 8px; border-radius:4px; color:var(--text-muted); font-weight:600; text-transform:uppercase; margin-left:5px;">${mat.type}</span>
                    <div style="font-size:14px; font-weight:600; color:var(--text-main); margin-top:5px;">${icon} ${mat.title}</div>
                </div>
                <button onclick="deleteGlobalMaterial(${mat.id})" style="background:transparent; border:none; color:var(--danger); cursor:pointer; font-size:14px;"><i class="fas fa-trash"></i></button>
            </div>
            
            <div style="display:flex; gap:10px; margin-top:5px; align-items: stretch;">
                <button class="btn-info" onclick="openSendToStudentModal(${mat.id})" style="flex:2; font-size:12px; padding:8px 0; display:flex; align-items:center; justify-content:center; border-radius:8px; height: 35px; min-height: 35px; box-sizing: border-box; border: none;">
                    <i class="fas fa-paper-plane" style="margin-right:5px;"></i> Send to Student
                </button>
                <a href="${mat.link}" target="_blank" class="btn-success" style="flex:1; font-size:12px; padding:8px 0; display:flex; align-items:center; justify-content:center; text-decoration:none; border-radius:8px; height: 35px; min-height: 35px; box-sizing: border-box; text-align: center;">
                    <i class="fas fa-eye" style="margin-right:5px;"></i> View
                </a>
            </div>
        `;
        container.appendChild(div);
    });

    // স্ক্রল কাউন্ট আপডেট করা
    currentLibDisplayCount += nextBatch.length;
}

// 🟢 Lazy Loading (Infinite Scroll) Scroll Detector
function handleLibraryScroll() {
    const container = document.getElementById('globalLibraryList');
    
    // ইউজার লিস্টের একদম নিচে পৌঁছালে নতুন ব্যাচ লোড হবে
    if (container.scrollTop + container.clientHeight >= container.scrollHeight - 15) {
        loadMoreLibraryItems();
    }
}

async function deleteGlobalMaterial(id) {
    Swal.fire({
        title: 'Delete from Library?',
        text: "Are you sure? (This won't remove it from students who already received it)",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'Yes, Delete'
    }).then(async (result) => {
        if (result.isConfirmed) {
            globalMaterials = globalMaterials.filter(m => m.id !== id);
            await saveData();
            renderGlobalMaterials();
        }
    });
}

// 🟢 Send Material to Student Portal Logic (Searchable with Profile Photos & WhatsApp)
let tempActiveStudents = []; // সার্চিং এর জন্য ডাটা স্টোর করতে

// Helper function to generate custom HTML list with photos
window.generateStudentListHtml = function(studentsList) {
    let html = '';
    studentsList.forEach(s => {
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        html += `
            <div class="student-select-item" onclick="selectStudentForMaterial(${s.id}, this)" style="display:flex; align-items:center; padding: 10px; border-bottom: 1px solid var(--border-color); border-left: 4px solid transparent; cursor:pointer; transition: all 0.2s; background: var(--bg-card);">
                <img src="${photoSrc}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid #e2e8f0; margin-right: 12px; flex-shrink: 0;">
                <div style="flex-grow: 1; text-align: left;">
                    <div style="font-weight: 600; font-size: 14px; color: var(--text-main);">${s.name}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">${s.class || 'N/A'}</div>
                </div>
            </div>
        `;
    });
    if(studentsList.length === 0) {
        html = `<div style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 13px;">No student found</div>`;
    }
    return html;
};

// Function to handle selection highlighting
window.selectStudentForMaterial = function(studentId, divElement) {
    document.getElementById('selected-student-id').value = studentId;
    const allItems = document.querySelectorAll('.student-select-item');
    allItems.forEach(item => {
        item.style.backgroundColor = 'var(--bg-card)';
        item.style.borderColor = 'transparent';
    });
    divElement.style.backgroundColor = 'rgba(99, 102, 241, 0.1)';
    divElement.style.borderColor = 'var(--primary)';
};

async function openSendToStudentModal(matId) {
    const material = globalMaterials.find(m => m.id === matId);
    if (!material) return;

    tempActiveStudents = students.filter(s => isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));
    let listHtml = generateStudentListHtml(tempActiveStudents);

    const result = await Swal.fire({
        title: 'Send Material',
        html: `
            <div style="text-align:left; margin-bottom:15px; font-size:13px; color:var(--text-main); background: var(--bg-input); padding: 10px; border-radius: 8px;">
                <strong>Material:</strong> ${material.title} <br>
                <span style="color:var(--info); font-weight:600;">${material.category}</span>
            </div>
            
            <input type="text" id="swal-search-student" class="swal2-input" placeholder="🔍 Search student by name..." style="width: 100%; margin: 0 0 10px 0; font-size: 14px; box-sizing: border-box;" onkeyup="filterSendStudentList()">
            
            <input type="hidden" id="selected-student-id" value="">
            
            <div id="send-mat-student-list" style="width:100%; max-height: 220px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 8px; background: var(--bg-card); box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                ${listHtml}
            </div>
            <div style="font-size:11px; color:var(--text-muted); text-align:left; margin-top:8px;">* Click on a student to select</div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        showDenyButton: true,
        confirmButtonText: '<i class="fas fa-paper-plane"></i> To Portal',
        denyButtonText: '<i class="fab fa-whatsapp"></i> WhatsApp',
        cancelButtonText: 'Cancel',
        cancelButtonColor: '#ef4444',
        confirmButtonColor: 'var(--primary)',
        denyButtonColor: '#25D366',
        preConfirm: () => {
            const val = document.getElementById('selected-student-id').value;
            if (!val) { Swal.showValidationMessage('Please select a student from the list'); return false; }
            return val;
        },
        preDeny: () => {
            const val = document.getElementById('selected-student-id').value;
            if (!val) { Swal.showValidationMessage('Please select a student from the list'); return false; }
            return val;
        }
    });

    if (result.isConfirmed && result.value) {
        assignMaterialToStudent(parseInt(result.value), material);
    } else if (result.isDenied && result.value) {
        sendMaterialViaWhatsApp(parseInt(result.value), material);
    }
}

// 🟢 WhatsApp-এ সরাসরি মেসেজ পাঠানোর ফাংশন
window.sendMaterialViaWhatsApp = function(studentId, material) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
    if (cleanPhone && cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;

    if (!cleanPhone) {
        Swal.fire('Error', 'Student phone number is missing!', 'error');
        return;
    }

    const waMsg = `Hello ${student.name},\n\nHere is your study material for Music Classes:\n\n*Topic:* ${material.title}\n*Category:* ${material.category}\n*Type:* ${material.type}\n\n*Link:* ${material.link}\n\nRegards,\nSrikanta Banerjee`;
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMsg)}`;
    
    window.open(waUrl, '_blank');
};

// 🔍 Search Box Filter Function
window.filterSendStudentList = function() {
    const filter = document.getElementById('swal-search-student').value.toUpperCase();
    const listContainer = document.getElementById('send-mat-student-list');
    
    const filteredStudents = tempActiveStudents.filter(s => {
        const text = `${s.name} (${s.class || 'N/A'})`.toUpperCase();
        return text.indexOf(filter) > -1;
    });
    
    listContainer.innerHTML = generateStudentListHtml(filteredStudents);
    document.getElementById('selected-student-id').value = ''; 
};

async function assignMaterialToStudent(studentId, material) {
    const studentIndex = students.findIndex(s => s.id === studentId);
    if (studentIndex === -1) return;

    const student = students[studentIndex];
    if (!student.study_materials) student.study_materials = [];

    student.study_materials.push({
        id: Date.now(), 
        title: material.title,
        type: material.type,
        link: material.link,
        date: new Date().toISOString().split('T')[0]
    });

    Swal.fire({
        title: 'Sent Fast!',
        text: `${material.title} added to ${student.name}'s portal.`,
        icon: 'success',
        timer: 1500,
        showConfirmButton: false
    });

    db.collection(COLLECTION_NAME).doc(DOC_ID).collection('students').doc(String(studentId)).update({
        study_materials: student.study_materials
    }).catch(e => console.log("Background sync pending"));
}
// ==========================================
// 🟢 PRACTICE TRACKER LOGIC (Instant Save & Optional Topic)
// ==========================================

function parseINDate(dateStr) {
    if (!dateStr) return new Date();
    const parts = dateStr.split('/');
    if (parts.length === 3) return new Date(parts[2], parts[1] - 1, parts[0]);
    return new Date(dateStr);
}

function formatPracticeTime(totalMins) {
    if (!totalMins || totalMins === 0) return "0m";
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
}

function getPracticeStats(student, filter = 'All') {
    let rawLogs = student.practice_log || [];
    let logs = [];
    
    if (filter !== 'All') {
        logs = rawLogs.filter(log => {
            let logInst = log.instrument;
            if (!logInst) {
                let cList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : ['Music'];
                logInst = cList.length > 0 ? cList[0] : 'Music';
            }
            return logInst.trim().toLowerCase() === filter.trim().toLowerCase();
        });
    } else {
        logs = rawLogs;
    }

    let stats = { today: 0, week: 0, month: 0, year: 0, lifetime: 0, avg: 0 };
    if (logs.length === 0) return stats;

    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    const dayOfWeek = now.getDay();
    const diff = now.getDate() - dayOfWeek;
    const weekStart = new Date(now);
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);
    
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    logs.forEach(log => {
        const mins = parseInt(log.minutes) || 0;
        stats.lifetime += mins;
        
        const logDate = parseINDate(log.date);
        logDate.setHours(0, 0, 0, 0);

        if (logDate.getTime() === now.getTime()) stats.today += mins;
        if (logDate >= weekStart && logDate <= now) stats.week += mins;
        if (logDate >= monthStart && logDate <= now) stats.month += mins;
        if (logDate >= yearStart && logDate <= now) stats.year += mins;
    });

    let firstPracticeDate = new Date(now);
    let earliestTime = now.getTime();
    logs.forEach(log => {
        const logDateObj = parseINDate(log.date);
        logDateObj.setHours(0, 0, 0, 0);
        if (logDateObj.getTime() < earliestTime) {
            earliestTime = logDateObj.getTime();
        }
    });
    firstPracticeDate = new Date(earliestTime);
    firstPracticeDate.setHours(0, 0, 0, 0);

    let totalDaysSinceStart = Math.floor((now - firstPracticeDate) / (1000 * 60 * 60 * 24)) + 1;

    let totalInactiveDays = 0;
    if (student.status && student.status.history && student.status.history.length > 0) {
        const historyAsc = [...student.status.history].sort((a, b) => new Date(a.date) - new Date(b.date));
        let inactiveStart = null;
        
        for (let i = 0; i < historyAsc.length; i++) {
            const hDate = new Date(historyAsc[i].date);
            hDate.setHours(0, 0, 0, 0);
            
            if (historyAsc[i].status === 'Inactive' && !inactiveStart) {
                inactiveStart = hDate;
            } else if (historyAsc[i].status === 'Active' && inactiveStart) {
                let start = inactiveStart > firstPracticeDate ? inactiveStart : firstPracticeDate;
                let end = hDate > now ? now : hDate;
                
                if (start < end) {
                    totalInactiveDays += Math.floor((end - start) / (1000 * 60 * 60 * 24));
                }
                inactiveStart = null; 
            }
        }
        
        if (inactiveStart) {
            let start = inactiveStart > firstPracticeDate ? inactiveStart : firstPracticeDate;
            let end = now;
            if (start < end) {
                totalInactiveDays += Math.floor((end - start) / (1000 * 60 * 60 * 24));
            }
        }
    }

    let activeDaysSinceStart = totalDaysSinceStart - totalInactiveDays;
    if (activeDaysSinceStart < 1) activeDaysSinceStart = 1;
    
    stats.avg = Math.round(stats.lifetime / activeDaysSinceStart);
    return stats;
}

// 🟢 আপডেটেড Practice Log সেভ ফাংশন (স্টুডেন্ট পোর্টাল ও মেইন প্রোফাইল সিঙ্ক ফিক্স)
window.submitPracticeLog = function(studentId) {
    const timeInputEl = document.getElementById('practiceTimeInput');
    const timeInputVal = timeInputEl ? timeInputEl.value : '';

    if (timeInputVal) {
        const now = new Date();
        const currentHours = now.getHours();
        const currentMinutes = now.getMinutes();
        const [inputHours, inputMinutes] = timeInputVal.split(':').map(Number);
        if (inputHours > currentHours || (inputHours === currentHours && inputMinutes > currentMinutes)) {
            Swal.fire('Error', 'Future time cannot be selected!', 'error');
            return; 
        }
    }
    
    const hrsInput = document.getElementById('practiceHours');
    const minsInput = document.getElementById('practiceMinutes');
    
    const hrs = hrsInput ? (parseInt(hrsInput.value) || 0) : 0;
    const rawMins = minsInput ? (parseInt(minsInput.value) || 0) : 0;
    const totalMinutes = (hrs * 60) + rawMins;

    let topic = document.getElementById('practiceTopic').value.trim();
    if (!topic) topic = "Regular Practice"; 

    const classSelectEl = document.getElementById('practiceClassSelect');
    const selectedInstrument = classSelectEl ? classSelectEl.value : 'Music';

    if (totalMinutes <= 0) {
        Swal.fire({ toast: true, position: 'top-end', icon: 'warning', title: 'Enter valid practice time!', showConfirmButton: false, timer: 2000 });
        return;
    }

    const now = new Date();
    const dateStr = now.toLocaleDateString('en-IN'); 
    const dayStr = now.toLocaleDateString('en-IN', { weekday: 'short' }); 
    let timeStr = timeInputVal ? formatTime12H(timeInputVal) : now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }); 

    const urlParams = new URLSearchParams(window.location.search);
    let managerUid = urlParams.get('manager') || localStorage.getItem('saved_manager_id');
    let isStudentPortal = false;
    
    if (managerUid && (window.location.href.includes('student=') || localStorage.getItem('saved_student_id'))) {
        isStudentPortal = true;
    }
    
    const targetUid = managerUid ? managerUid : DOC_ID;

    let studentIndex = students.findIndex(s => String(s.id) === String(studentId));
    if (studentIndex === -1) return;
    let studentData = students[studentIndex];

    const currentMonthStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}`;
    const newLog = {
        id: Date.now(),
        studentId: studentId,
        studentName: studentData.name,
        studentPhoto: studentData.photo || '',
        minutes: totalMinutes,
        topic: topic,
        instrument: selectedInstrument,
        date: dateStr,
        day: dayStr,
        time: timeStr
    };

    // ১. মাসিক ফোল্ডারে সেভ করা
    db.collection('music_classes').doc(targetUid).collection('practice_logs').doc(currentMonthStr).set({
        records: firebase.firestore.FieldValue.arrayUnion(newLog)
    }, { merge: true }).catch(e => console.log(e));

    if (typeof window.globalPracticeLogs !== 'undefined') window.globalPracticeLogs.unshift(newLog);
    if (!studentData.practice_log) studentData.practice_log = [];
    studentData.practice_log.unshift(newLog);

    // ২. মেইন স্টুডেন্ট প্রোফাইলে সেভ করা (এখন স্টুডেন্ট পোর্টাল থেকেও সেভ হবে)
    db.collection('music_classes').doc(targetUid).collection('students').doc(String(studentId)).update({
        practice_log: studentData.practice_log
    }).catch(e => console.log("Student Profile sync queued."));

    if (hrsInput) hrsInput.value = '';
    if (minsInput) minsInput.value = '';
    document.getElementById('practiceTopic').value = '';
    if(timeInputEl) timeInputEl.value = '';
    
    let displayTime = hrs > 0 ? `${hrs}h ${rawMins}m` : `${rawMins} mins`;
    Swal.fire({ title: 'Great Job! 🌟', text: `Logged ${displayTime}!`, icon: 'success', timer: 2000, showConfirmButton: false });
    
    if (isStudentPortal) {
        window.renderPracticeHistoryPortal(studentData); 
    } else {
        window.renderPracticeLogTeacher(studentId);
        if (typeof window.renderDashboard === 'function') window.renderDashboard();
    }
};

window.renderPracticeHistoryPortal = function(student) {
    const existingIdx = students.findIndex(s => String(s.id) === String(student.id));
    if(existingIdx === -1) students.push(student);
    else students[existingIdx] = student;

    const container = document.getElementById('practiceHistoryPortal');
    if (!container) return;

    const canLogPractice = student.allow_practice_log !== false;

    let classList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : [];
    const filterSelect = document.getElementById('studentPortalPracticeFilter');
    const selectedFilter = filterSelect ? filterSelect.value : 'All';

    let filterDropdownHtml = '';
    if (classList.length > 1) {
        let options = '<option value="All">All Subjects</option>';
        classList.forEach(c => {
            options += `<option value="${c}" ${selectedFilter === c ? 'selected' : ''}>${c}</option>`;
        });
        filterDropdownHtml = `
            <div style="display:flex; justify-content:flex-end; margin-bottom:12px;">
                <select id="studentPortalPracticeFilter" onchange="renderPracticeHistoryPortal(students.find(s => String(s.id) === String(${student.id})))" style="padding: 6px 12px; font-size: 12px; font-weight: 600; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; outline: none; cursor:pointer;">
                    ${options}
                </select>
            </div>
        `;
    }

    const stats = getPracticeStats(student, selectedFilter);

    let statsHtml = filterDropdownHtml + `
        <div style="background: #ffecd6; padding: 15px; border-radius: 12px; border: 1px solid #fdba74; margin-bottom: 15px;">
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">
                <div style="background: #e0f2fe; padding: 12px 5px; border-radius: 8px; text-align: center; border: 1px solid #bae6fd;">
                    <div style="font-size: 10px; color: #0369a1; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">Today</div>
                    <div style="font-size: 16px; font-weight: 900; color: #0c4a6e;">${formatPracticeTime(stats.today)}</div>
                </div>
                <div style="background: #fef9c3; padding: 12px 5px; border-radius: 8px; text-align: center; border: 1px solid #fde047;">
                    <div style="font-size: 10px; color: #a16207; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">This Week</div>
                    <div style="font-size: 16px; font-weight: 900; color: #713f12;">${formatPracticeTime(stats.week)}</div>
                </div>
                <div style="background: #ffedd5; padding: 12px 5px; border-radius: 8px; text-align: center; border: 1px solid #fdba74;">
                    <div style="font-size: 10px; color: #c2410c; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">This Month</div>
                    <div style="font-size: 16px; font-weight: 900; color: #7c2d12;">${formatPracticeTime(stats.month)}</div>
                </div>
                <div style="background: #f3e8ff; padding: 12px 5px; border-radius: 8px; text-align: center; border: 1px solid #d8b4fe;">
                    <div style="font-size: 10px; color: #7e22ce; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">This Year</div>
                    <div style="font-size: 16px; font-weight: 900; color: #581c87;">${formatPracticeTime(stats.year)}</div>
                </div>
                <div style="background: #dcfce7; padding: 12px 5px; border-radius: 8px; text-align: center; border: 1px solid #86efac;">
                    <div style="font-size: 10px; color: #15803d; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">Lifetime</div>
                    <div style="font-size: 16px; font-weight: 900; color: #14532d;">${formatPracticeTime(stats.lifetime)}</div>
                </div>
                <div style="background: #f1f5f9; padding: 12px 5px; border-radius: 8px; text-align: center; border: 1px solid #cbd5e1;">
                    <div style="font-size: 10px; color: #475569; font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">Daily Avg</div>
                    <div style="font-size: 16px; font-weight: 900; color: #0f172a;">${formatPracticeTime(stats.avg)}</div>
                </div>
            </div>
        </div>
    `;

    let filteredLogs = student.practice_log || [];
    if (selectedFilter !== 'All') {
        filteredLogs = filteredLogs.filter(log => {
            let logInst = log.instrument;
            if (!logInst) {
                let cList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : ['Music'];
                logInst = cList.length > 0 ? cList[0] : 'Music';
            }
            return logInst.trim().toLowerCase() === selectedFilter.trim().toLowerCase();
        });
    }

    if (filteredLogs.length === 0) {
        container.innerHTML = statsHtml + '<div style="text-align:center; color:#b45309; font-size:13px; font-weight:600; padding-top: 10px;">No practice logged yet.</div>';
        container.style.padding = '0'; 
        container.style.border = 'none'; 
        container.style.background = 'transparent';
        return;
    }

    // 🟢 ছবির মতো প্র্যাকটিস লিস্ট ডিজাইন (Extra Small / Compact)
    let listHtml = '<div style="max-height: 250px; overflow-y: auto; padding-right: 5px;">';
    
    filteredLogs.forEach(log => { 
        let displayInst = log.instrument;
        if (!displayInst) {
            let cList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : [];
            displayInst = cList.length > 0 ? cList[0] : '';
        }
        let instrumentBadge = displayInst && classList.length > 1 ? `<span style="background: var(--bg-body); color: var(--primary); padding: 2px 4px; border-radius: 3px; font-size: 8.5px; margin-left: 4px; border: 1px solid var(--border-color);">${displayInst}</span>` : '';
        
        let deleteButtonHtml = canLogPractice ? `<button onclick="deletePracticeLog(${student.id}, ${log.id}, 'student')" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:12px; padding:3px; margin-left: 4px;" title="Delete"><i class="fas fa-trash"></i></button>` : '';

        // তারিখ ফরম্যাট
        const parts = log.date.split('/');
        const niceDate = parts.length === 3 ? `${parts[0]}/${parts[1]}/${parts[2]}` : log.date;

        listHtml += `
            <div style="background: var(--bg-card); padding: 6px 8px; border-radius: 6px; margin-bottom: 6px; border: 1px solid var(--border-color); border-left: 4px solid var(--primary); display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
                <div style="flex: 1;">
                    <div style="color: var(--text-main); font-size: 12px; font-weight: 800; margin-bottom: 3px;">${log.topic} ${instrumentBadge}</div>
                    <div style="font-size: 10px; color: var(--text-muted); display: flex; align-items: center; gap: 4px; font-weight: 500;">
                        <i class="far fa-calendar-alt" style="color: var(--primary); font-size: 10px;"></i> ${niceDate} (${log.day}) 
                        <i class="far fa-clock" style="color: var(--primary); font-size: 10px; margin-left: 3px;"></i> ${log.time}
                    </div>
                </div>
                <div style="display:flex; align-items:center;">
                    <div style="background: var(--primary); color: #ffffff; padding: 4px 6px; border-radius: 5px; text-align: center; min-width: 32px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                        <div style="font-size: 13px; font-weight: 900; line-height: 1;">${log.minutes}</div>
                        <div style="font-size: 8.5px; font-weight: 700; margin-top: 1px;">mins</div>
                    </div>
                    ${deleteButtonHtml}
                </div>
            </div>`;
    });
    
    listHtml += '</div>';

    container.innerHTML = statsHtml + listHtml;
    container.style.padding = '0'; 
    container.style.border = 'none'; 
    container.style.background = 'transparent';
};

window.renderPracticeLogTeacher = function(studentId) {
    const student = students.find(s => s.id === studentId);
    const container = document.getElementById('modalPracticeList');
    const filterSelect = document.getElementById('teacherPracticeFilter');
    if (!container || !student) return;

    let classList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : [];

    if (filterSelect) {
        if (classList.length <= 1) {
            filterSelect.style.display = 'none'; 
        } else {
            filterSelect.style.display = 'block'; 
            if (filterSelect.options.length <= 1) { 
                let filterHtml = '<option value="All">All Subjects</option>';
                classList.forEach(c => {
                    filterHtml += `<option value="${c}">${c}</option>`;
                });
                filterSelect.innerHTML = filterHtml;
            }
        }
    }

    const selectedFilter = (filterSelect && filterSelect.style.display !== 'none') ? filterSelect.value : 'All';

    let statsContainer = document.getElementById('teacherPracticeStatsObj');
    if (!statsContainer) {
        statsContainer = document.createElement('div');
        statsContainer.id = 'teacherPracticeStatsObj';
        container.parentElement.parentElement.insertBefore(statsContainer, container.parentElement);
    }

    const stats = getPracticeStats(student, selectedFilter);
    
    // 🟢 Red Circle ফিক্স: ফন্ট সাইজ এবং প্যাডিং কমানো হয়েছে
    statsContainer.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px;">
            <div style="background: var(--bg-body); padding: 10px 4px; border-radius: 8px; text-align: center; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                <div style="font-size: 9px; color: var(--text-main); font-weight: 800; text-transform: uppercase; margin-bottom: 4px; opacity: 0.85; letter-spacing: 0.5px;">Today</div>
                <div style="font-size: 15px; font-weight: 900; color: #a855f7;">${formatPracticeTime(stats.today)}</div>
            </div>
            <div style="background: var(--bg-body); padding: 10px 4px; border-radius: 8px; text-align: center; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                <div style="font-size: 9px; color: var(--text-main); font-weight: 800; text-transform: uppercase; margin-bottom: 4px; opacity: 0.85; letter-spacing: 0.5px;">This Week</div>
                <div style="font-size: 15px; font-weight: 900; color: #eab308;">${formatPracticeTime(stats.week)}</div>
            </div>
            <div style="background: var(--bg-body); padding: 10px 4px; border-radius: 8px; text-align: center; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                <div style="font-size: 9px; color: var(--text-main); font-weight: 800; text-transform: uppercase; margin-bottom: 4px; opacity: 0.85; letter-spacing: 0.5px;">This Month</div>
                <div style="font-size: 15px; font-weight: 900; color: #ef4444;">${formatPracticeTime(stats.month)}</div>
            </div>
            <div style="background: var(--bg-body); padding: 10px 4px; border-radius: 8px; text-align: center; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                <div style="font-size: 9px; color: var(--text-main); font-weight: 800; text-transform: uppercase; margin-bottom: 4px; opacity: 0.85; letter-spacing: 0.5px;">This Year</div>
                <div style="font-size: 15px; font-weight: 900; color: #3b82f6;">${formatPracticeTime(stats.year)}</div>
            </div>
            <div style="background: var(--bg-body); padding: 10px 4px; border-radius: 8px; text-align: center; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                <div style="font-size: 9px; color: var(--text-main); font-weight: 800; text-transform: uppercase; margin-bottom: 4px; opacity: 0.85; letter-spacing: 0.5px;">Lifetime</div>
                <div style="font-size: 15px; font-weight: 900; color: #10b981;">${formatPracticeTime(stats.lifetime)}</div>
            </div>
            <div style="background: var(--bg-body); padding: 10px 4px; border-radius: 8px; text-align: center; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                <div style="font-size: 9px; color: var(--text-main); font-weight: 800; text-transform: uppercase; margin-bottom: 4px; opacity: 0.85; letter-spacing: 0.5px;">Daily Avg</div>
                <div style="font-size: 15px; font-weight: 900; color: #ec4899;">${formatPracticeTime(stats.avg)}</div>
            </div>
        </div>
    `;

    container.innerHTML = '';
    
    if (container.parentElement) {
        container.parentElement.style.maxHeight = '250px';
        container.parentElement.style.paddingRight = '5px';
    }

    let filteredLogs = student.practice_log || [];
    
    if (selectedFilter !== 'All') {
        filteredLogs = filteredLogs.filter(log => {
            let logInstrument = log.instrument;
            if (!logInstrument) {
                let cList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : ['Music'];
                logInstrument = cList.length > 0 ? cList[0] : 'Music';
            }
            return logInstrument.trim().toLowerCase() === selectedFilter.trim().toLowerCase();
        });
    }

    if (filteredLogs.length > 0) {
        // 🟢 Blue Circle ফিক্স: কার্ডগুলোকে ছোট করা হয়েছে
        filteredLogs.forEach(log => {
            let displayInstrument = log.instrument;
            if (!displayInstrument) {
                let cList = student.class ? student.class.split(/[\/,]+/).map(c => c.trim()).filter(c => c.length > 0) : [];
                displayInstrument = cList.length > 0 ? cList[0] : '';
            }

            let instrumentBadge = displayInstrument && classList.length > 1 ? `<span style="font-size: 8px; background: rgba(59, 130, 246, 0.1); color: var(--info); padding: 1px 4px; border-radius: 3px; border: 1px solid rgba(59, 130, 246, 0.2); margin-left: 4px;">${displayInstrument}</span>` : '';
            
            const parts = log.date.split('/');
            const niceDate = parts.length === 3 ? `${parts[0]}/${parts[1]}/${parts[2]}` : log.date;

            container.innerHTML += `
                <li style="background: var(--bg-card); padding: 6px 8px; border-radius: 6px; margin-bottom: 6px; border: 1px solid var(--border-color); border-left: 3px solid var(--primary); display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 2px rgba(0,0,0,0.02);">
                    <div style="flex: 1;">
                        <div style="color: var(--primary); font-size: 12px; font-weight: 800; margin-bottom: 2px;">${log.topic} ${instrumentBadge}</div>
                        <div style="font-size: 9px; color: var(--text-muted); display: flex; align-items: center; gap: 4px; font-weight: 500;">
                            <span><i class="far fa-calendar-alt"></i> ${niceDate}</span>
                            <span><i class="far fa-clock"></i> ${log.time}</span>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap: 6px;">
                        <div style="background: var(--primary); color: white; padding: 3px 6px; border-radius: 4px; text-align: center; line-height: 1;">
                            <div style="font-size: 11px; font-weight: bold;">${log.minutes}</div>
                            <div style="font-size: 7px; font-weight: 600; margin-top:1px;">mins</div>
                        </div>
                        <button onclick="editPracticeLogTeacher(${student.id}, ${log.id})" style="background:none; border:none; color:var(--warning); cursor:pointer; font-size:11px; padding: 2px;" title="Edit"><i class="fas fa-edit"></i></button>
                        <button onclick="deletePracticeLog(${student.id}, ${log.id}, 'teacher')" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:11px; padding: 2px;" title="Delete"><i class="fas fa-trash"></i></button>
                    </div>
                </li>`;
        });
    } else {
        container.innerHTML = '<li style="padding: 10px; text-align: center; color: var(--text-muted); font-size: 11px;">No practice records found.</li>';
    }
};

window.deletePracticeLog = async function(studentId, logId, context) {
    const result = await Swal.fire({
        title: 'Delete Practice Log?',
        text: "Are you sure?",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, Delete'
    });

    if (result.isConfirmed) {
        const urlParams = new URLSearchParams(window.location.search);
        const managerUid = urlParams.get('manager');
        const targetUid = managerUid ? managerUid : DOC_ID;

        let studentIndex = students.findIndex(s => String(s.id) === String(studentId));
        if (studentIndex === -1) return;
        let studentData = students[studentIndex];

        const logToDelete = studentData.practice_log.find(log => String(log.id) === String(logId));
        if (!logToDelete) return;

        studentData.practice_log = studentData.practice_log.filter(log => String(log.id) !== String(logId));
        if (typeof window.globalPracticeLogs !== 'undefined') {
            window.globalPracticeLogs = window.globalPracticeLogs.filter(log => String(log.id) !== String(logId));
        }

        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Deleted successfully!', showConfirmButton: false, timer: 1500 });
        
        if (context === 'student') {
            renderPracticeHistoryPortal(studentData);
        } else {
            renderPracticeLogTeacher(studentId);
            if(typeof renderDashboard === 'function') renderDashboard(); 
        }

        db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).update({
            practice_log: studentData.practice_log
        }).catch(e => console.log(e));

        // 🟢 মাস অনুযায়ী ডিলিট লজিক
        let logMonthStr = `${new Date().getFullYear()}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}`; 
        if(logToDelete.date) {
            const parts = logToDelete.date.split('/');
            if (parts.length === 3) logMonthStr = `${parts[2]}-${parts[1].padStart(2,'0')}`;
        }

        const monthRef = db.collection(COLLECTION_NAME).doc(targetUid).collection('practice_logs').doc(logMonthStr);
        
        try {
            const monthDoc = await monthRef.get();
            if (monthDoc.exists) {
                let records = monthDoc.data().records || [];
                records = records.filter(r => String(r.id) !== String(logId));
                await monthRef.update({ records: records });
            }
        } catch (error) {
            console.log("Background delete sync failed", error);
        }
    }
};

window.editPracticeLogTeacher = async function(studentId, logId) {
    const student = students.find(s => String(s.id) === String(studentId));
    if (!student) return;

    const logIndex = student.practice_log.findIndex(l => String(l.id) === String(logId));
    if (logIndex === -1) return;
    
    const oldLog = student.practice_log[logIndex]; 

    // 🟢 HTML input-এ দেখানোর জন্য Date কনভার্ট করা (DD/MM/YYYY -> YYYY-MM-DD)
    let isoDate = "";
    if(oldLog.date && oldLog.date.includes('/')) {
        const parts = oldLog.date.split('/');
        if(parts.length === 3) isoDate = `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
    }

    // 🟢 HTML input-এ দেখানোর জন্য Time কনভার্ট করা (08:30 PM -> 20:30)
    let time24 = "";
    try {
        if(oldLog.time) {
            const [time, modifier] = oldLog.time.split(' ');
            let [hours, minutes] = time.split(':');
            if (hours === '12') hours = '00';
            if (modifier && modifier.toUpperCase() === 'PM') hours = parseInt(hours, 10) + 12;
            time24 = `${hours.toString().padStart(2, '0')}:${minutes}`;
        }
    } catch(e) { time24 = ""; }

    // 🟢 ফর্ম ওপেন করা
    const { value: formValues } = await Swal.fire({
        title: 'Edit Practice Log',
        html: `
            <div style="text-align:left; font-size:12px; margin-bottom:3px; color:var(--text-main); padding-left:10%;">Date</div>
            <input id="edit-prac-date" type="date" class="swal2-input" value="${isoDate}" style="width: 80%; margin-top:0; margin-bottom:10px;">
            
            <div style="text-align:left; font-size:12px; margin-bottom:3px; color:var(--text-main); padding-left:10%;">Time</div>
            <input id="edit-prac-time" type="time" class="swal2-input" value="${time24}" style="width: 80%; margin-top:0; margin-bottom:10px;">

            <div style="text-align:left; font-size:12px; margin-bottom:3px; color:var(--text-main); padding-left:10%;">Duration (Mins)</div>
            <input id="edit-prac-mins" type="number" class="swal2-input" value="${oldLog.minutes}" style="width: 80%; margin-top:0; margin-bottom:10px;">
            
            <div style="text-align:left; font-size:12px; margin-bottom:3px; color:var(--text-main); padding-left:10%;">Topic</div>
            <input id="edit-prac-topic" type="text" class="swal2-input" value="${oldLog.topic}" style="width: 80%; margin-top:0;">
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Save Changes',
        confirmButtonColor: 'var(--success)',
        preConfirm: () => {
            const dateVal = document.getElementById('edit-prac-date').value;
            const timeVal = document.getElementById('edit-prac-time').value;
            const mins = document.getElementById('edit-prac-mins').value;
            let topic = document.getElementById('edit-prac-topic').value.trim();
            
            if (!dateVal || !mins || mins <= 0) {
                Swal.showValidationMessage('Date and valid minutes are required!');
                return false;
            }
            if (!topic) topic = "Regular Practice";

            // 🟢 ডেটাবেসে সেভ করার জন্য Date আবার DD/MM/YYYY এ কনভার্ট করা
            const dObj = new Date(dateVal);
            const newDateStr = dObj.toLocaleDateString('en-IN');
            const newDayStr = dObj.toLocaleDateString('en-IN', { weekday: 'short' });

            // 🟢 Time আবার 12 Hour Format এ কনভার্ট করা
            let newTimeStr = "";
            if(timeVal) {
                const [h, m] = timeVal.split(':');
                const ampm = h >= 12 ? 'PM' : 'AM';
                const h12 = h % 12 || 12;
                newTimeStr = `${h12}:${m} ${ampm}`;
            }

            return { 
                date: newDateStr, 
                day: newDayStr,
                time: newTimeStr,
                minutes: parseInt(mins), 
                topic: topic 
            };
        }
    });

    // 🟢 ডেটা সেভ করা
    if (formValues) {
        const newLog = { ...oldLog, ...formValues };
        student.practice_log[logIndex] = newLog;

        if (typeof window.globalPracticeLogs !== 'undefined') {
            const gIndex = window.globalPracticeLogs.findIndex(l => String(l.id) === String(logId));
            if (gIndex > -1) window.globalPracticeLogs[gIndex] = newLog;
        }

        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Updated successfully!', showConfirmButton: false, timer: 1500 });
        renderPracticeLogTeacher(studentId);
        if(typeof renderDashboard === 'function') renderDashboard();

        const urlParams = new URLSearchParams(window.location.search);
        const targetUid = urlParams.get('manager') || DOC_ID;

        // স্টুডেন্ট ডকুমেন্টে সেভ
        db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).update({
            practice_log: student.practice_log
        }).catch(e => console.log(e));

        // 🟢 Monthly Subcollection এ এডিট সেভ
        let logMonthStr = `${new Date().getFullYear()}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}`; 
        if(oldLog.date) {
            const parts = oldLog.date.split('/');
            if (parts.length === 3) logMonthStr = `${parts[2]}-${parts[1].padStart(2,'0')}`;
        }

        const monthRef = db.collection(COLLECTION_NAME).doc(targetUid).collection('practice_logs').doc(logMonthStr);
        try {
            const monthDoc = await monthRef.get();
            if (monthDoc.exists) {
                let records = monthDoc.data().records || [];
                const recIndex = records.findIndex(r => String(r.id) === String(logId));
                if (recIndex > -1) {
                    records[recIndex] = newLog;
                    await monthRef.update({ records: records });
                }
            }
        } catch (error) {
            console.log("Background edit sync failed", error);
        }
    }
};
// ==========================================
// 🟢 STATUS HISTORY EDIT & DELETE LOGIC
// ==========================================

window.editStatusHistory = async function(studentId, index) {
    const student = students.find(s => s.id === studentId);
    if (!student || !student.status.history || !student.status.history[index]) return;

    const entry = student.status.history[index];

    const { value: formValues } = await Swal.fire({
        title: 'Edit Status History',
        html: `
            <label style="font-size:12px; text-align:left; display:block; width:85%; margin: 0 auto;">Status</label>
            <select id="edit-status-type" class="swal2-select" style="width: 85%; margin-top: 0; margin-bottom: 10px;">
                <option value="Active" ${entry.status === 'Active' ? 'selected' : ''}>Active</option>
                <option value="Inactive" ${entry.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
            </select>
            
            <label style="font-size:12px; text-align:left; display:block; width:85%; margin: 0 auto;">Date</label>
            <input id="edit-status-date" type="date" class="swal2-input" value="${entry.date}" style="width: 85%; margin-top: 0; margin-bottom: 10px;">
            
            <label style="font-size:12px; text-align:left; display:block; width:85%; margin: 0 auto;">Note</label>
            <input id="edit-status-note" type="text" class="swal2-input" value="${entry.note || ''}" placeholder="Reason/Note" style="width: 85%; margin-top: 0;">
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Save Changes',
        confirmButtonColor: 'var(--success)',
        preConfirm: () => {
            const status = document.getElementById('edit-status-type').value;
            const date = document.getElementById('edit-status-date').value;
            const note = document.getElementById('edit-status-note').value.trim();
            if (!date) {
                Swal.showValidationMessage('Please select a date');
            }
            return { status, date, note };
        }
    });

    if (formValues) {
        student.status.history[index] = {
            status: formValues.status,
            date: formValues.date,
            note: formValues.note
        };

        // Date অনুযায়ী হিস্ট্রি সর্ট করা এবং লেটেস্ট স্ট্যাটাস অনুযায়ী মেইন স্ট্যাটাস আপডেট করা
        student.status.history.sort((a, b) => new Date(b.date) - new Date(a.date));
        student.status.isActive = student.status.history.length > 0 ? (student.status.history[0].status === 'Active') : true;

        try {
            const urlParams = new URLSearchParams(window.location.search);
            const managerUid = urlParams.get('manager');
            const targetUid = managerUid ? managerUid : DOC_ID;
            
            await db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).update({
                status: student.status
            });
        } catch(e) { console.log("Will sync later", e); }

        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Status updated!', showConfirmButton: false, timer: 1500 });
        showStudentDetails(studentId); // Modal রিফ্রেশ
        loadAllData(); // Dashboard ও List রিফ্রেশ
    }
};

window.deleteStatusHistory = async function(studentId, index) {
    const student = students.find(s => s.id === studentId);
    if (!student || !student.status.history || !student.status.history[index]) return;

    Swal.fire({
        title: 'Delete History?',
        text: "Are you sure you want to remove this record?",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, Delete'
    }).then(async (result) => {
        if (result.isConfirmed) {
            student.status.history.splice(index, 1);

            // Date অনুযায়ী হিস্ট্রি সর্ট করা এবং লেটেস্ট স্ট্যাটাস অনুযায়ী মেইন স্ট্যাটাস আপডেট করা
            student.status.history.sort((a, b) => new Date(b.date) - new Date(a.date));
            student.status.isActive = student.status.history.length > 0 ? (student.status.history[0].status === 'Active') : true;

            try {
                const urlParams = new URLSearchParams(window.location.search);
                const managerUid = urlParams.get('manager');
                const targetUid = managerUid ? managerUid : DOC_ID;
                
                await db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).update({
                    status: student.status
                });
            } catch(e) { console.log("Will sync later", e); }

            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Deleted successfully!', showConfirmButton: false, timer: 1500 });
            showStudentDetails(studentId); // Modal রিফ্রেশ
            loadAllData(); // Dashboard ও List রিফ্রেশ
        }
    });
};
// ==========================================
// 🟢 SECURE PERMANENT DELETE LOGIC
// ==========================================

window.initiateDeleteStudent = function(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    // প্রথম কনফার্মেশন
    Swal.fire({
        title: `Delete ${student.name}?`,
        text: "This will remove all profile, attendance, and fee records.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Yes, proceed',
        cancelButtonText: 'Cancel'
    }).then((result) => {
        if (result.isConfirmed) {
            
            // দ্বিতীয় কনফার্মেশন (ফাইনাল ওয়ার্নিং)
            Swal.fire({
                title: 'Are you ABSOLUTELY sure?',
                html: `<span style="color:red; font-weight:bold;">This action CANNOT be undone!</span><br>All data will be lost forever.`,
                icon: 'error',
                showCancelButton: true,
                confirmButtonColor: '#ef4444',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'I am sure, DELETE',
                cancelButtonText: 'Cancel'
            }).then((result2) => {
                if (result2.isConfirmed) {
                    
                    // পিন কোড চাওয়ার জন্য আপনার তৈরি করা secureAction কল করা হলো
                    secureAction(() => executePermanentDelete(studentId));
                    
                }
            });
        }
    });
};

window.executePermanentDelete = async function(studentId) {
    Swal.fire({ 
        title: 'Deleting...', 
        text: 'Removing student data from database.',
        allowOutsideClick: false, 
        didOpen: () => { Swal.showLoading(); } 
    });

    try {
        const urlParams = new URLSearchParams(window.location.search);
        const managerUid = urlParams.get('manager');
        const targetUid = managerUid ? managerUid : DOC_ID;

        // ১. লোকাল স্টুডেন্ট লিস্ট (Array) থেকে মুছে ফেলা
        const studentIndex = students.findIndex(s => s.id === studentId);
        if(studentIndex > -1) {
            students.splice(studentIndex, 1);
        }

        // ২. ফায়ারবেস ডেটাবেস থেকে স্টুডেন্ট ডকুমেন্ট ডিলিট করা
        await db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).delete();

        // ৩. Monthly Subcollection থেকে ডেটা মুছে ফেলা
        const updatesByMonthAtt = {};
        for (let date in attendance) {
            if (attendance[date][studentId]) {
                delete attendance[date][studentId];
                const monthStr = date.substring(0, 7); // YYYY-MM
                if(!updatesByMonthAtt[monthStr]) updatesByMonthAtt[monthStr] = {};
                updatesByMonthAtt[monthStr][`records.${date}.${studentId}`] = firebase.firestore.FieldValue.delete();
            }
        }
        for (let month in updatesByMonthAtt) {
            db.collection(COLLECTION_NAME).doc(targetUid).collection('attendance').doc(month).update(updatesByMonthAtt[month]).catch(e=>console.log(e));
        }

        const updatesByMonthFees = {};
        for (let month in fees) {
            if (fees[month][studentId]) {
                delete fees[month][studentId];
                if(!updatesByMonthFees[month]) updatesByMonthFees[month] = {};
                updatesByMonthFees[month][`records.${month}.${studentId}`] = firebase.firestore.FieldValue.delete();
            }
        }
        for (let month in updatesByMonthFees) {
            db.collection(COLLECTION_NAME).doc(targetUid).collection('fees').doc(month).update(updatesByMonthFees[month]).catch(e=>console.log(e));
        }

        // ৪. ডেটাবেস রিফ্রেশ করা এবং UI আপডেট করা
        loadAllData(); // এটি টেবিল, ড্যাশবোর্ড সবকিছু রিফ্রেশ করে দেবে

        Swal.fire('Deleted!', 'Student data has been completely removed.', 'success');

    } catch (error) {
        console.error("Error deleting student:", error);
        Swal.fire('Error', 'Failed to delete student data. Check your internet connection.', 'error');
    }
};

// ==========================================================
// 🟢 RESTORE SINGLE STUDENT FROM FULL BACKUP LOGIC
// ==========================================================

window.importSingleStudentFromFullBackup = function(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = ''; // ইনপুট রিসেট করা

    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const json = e.target.result;
            const backupData = JSON.parse(json);

            // চেক করা হচ্ছে এটি ফুল ব্যাকআপ ফাইল কিনা
            if (!backupData || !backupData.students || !Array.isArray(backupData.students)) {
                Swal.fire('Error', 'Invalid Full Backup file.', 'error');
                return;
            }

            // স্টুডেন্টদের নাম অ্যালফাবেটিক্যালি সাজানো
            const sortedStudents = backupData.students.sort((a,b) => a.name.localeCompare(b.name));
            
            // ড্রপডাউন লিস্ট তৈরি
            let optionsHtml = '<select id="single-restore-select" class="swal2-select" style="width: 90%; font-size: 14px;">';
            optionsHtml += '<option value="">-- Select a student to restore --</option>';
            
            sortedStudents.forEach(s => {
                optionsHtml += `<option value="${s.id}">${s.name} (ID: ${s.serial_no})</option>`;
            });
            optionsHtml += '</select>';

            // স্টুডেন্ট সিলেক্ট করার পপআপ
            const { value: selectedId, isConfirmed } = await Swal.fire({
                title: 'Select Student',
                html: `<p style="font-size:13px; color:var(--text-muted);">Choose which student's data you want to extract from this Full Backup:</p>${optionsHtml}`,
                focusConfirm: false,
                showCancelButton: true,
                confirmButtonText: 'Restore Student',
                confirmButtonColor: 'var(--success)',
                preConfirm: () => {
                    const val = document.getElementById('single-restore-select').value;
                    if (!val) Swal.showValidationMessage('Please select a student from the list');
                    return val;
                }
            });

            if (isConfirmed && selectedId) {
                executeSingleRestoreFromFullBackup(backupData, parseInt(selectedId));
            }
        } catch (err) {
            console.error("Single Restore Error:", err);
            Swal.fire('Error', 'Failed to read or parse the backup file.', 'error');
        }
    };
    reader.readAsText(file);
};

window.executeSingleRestoreFromFullBackup = async function(backupData, studentId) {
    Swal.fire({ 
        title: 'Restoring...', 
        text: 'Extracting student data from full backup...',
        allowOutsideClick: false, 
        didOpen: () => { Swal.showLoading(); } 
    });

    try {
        const urlParams = new URLSearchParams(window.location.search);
        const targetUid = urlParams.get('manager') || DOC_ID;

        // ১. ব্যাকআপ থেকে স্টুডেন্ট প্রোফাইল বের করা
        const studentToRestore = backupData.students.find(s => s.id === studentId);
        if (!studentToRestore) throw new Error("Student not found in backup");

        // ২. লোকাল অ্যারেতে আপডেট করা
        const existingIndex = students.findIndex(s => s.id === studentId);
        if (existingIndex > -1) {
            students[existingIndex] = studentToRestore;
        } else {
            students.push(studentToRestore);
        }

        // ৩. ফায়ারবেসে স্টুডেন্ট প্রোফাইল সেভ করা
        await db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).set(studentToRestore);

        // ৪. ফুল ব্যাকআপের Attendance থেকে শুধু এই স্টুডেন্টের ডেটা ফিল্টার করা
        let needsDbSync = false;
        if (backupData.attendance) {
            Object.keys(backupData.attendance).forEach(date => {
                if (backupData.attendance[date][studentId]) {
                    if (!attendance[date]) attendance[date] = {};
                    attendance[date][studentId] = backupData.attendance[date][studentId];
                    needsDbSync = true;
                }
            });
        }

        // ৫. ফুল ব্যাকআপের Fees থেকে শুধু এই স্টুডেন্টের ডেটা ফিল্টার করা
        if (backupData.fees) {
            Object.keys(backupData.fees).forEach(month => {
                if (backupData.fees[month][studentId]) {
                    if (!fees[month]) fees[month] = {};
                    fees[month][studentId] = backupData.fees[month][studentId];
                    needsDbSync = true;
                }
            });
        }

        // ৬. মেইন ডেটাবেসে Attendance ও Fees সিঙ্ক করা (Yearly Sub-collection)
        if (needsDbSync) {
            await window.syncAttendanceToFirebase();
            await window.syncFeesToFirebase();
        }

        // ৭. UI রিফ্রেশ
        loadAllData(); 
        
        Swal.fire({
            title: 'Welcome Back!',
            text: `${studentToRestore.name}'s profile, fees, and attendance have been perfectly restored from the full backup.`,
            icon: 'success',
            confirmButtonColor: 'var(--primary)'
        });

    } catch(e) {
        console.error(e);
        Swal.fire('Error', 'Failed to restore student. Check your connection.', 'error');
    }
};
// ==========================================
// 🟢 SINGLE STUDENT BACKUP & RESTORE LOGIC
// ==========================================

// --- ১. ব্যাকআপ নেওয়ার ফাংশন ---
window.exportSingleStudent = async function(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    Swal.fire({
        title: 'Preparing Backup...',
        text: `Gathering ALL data for ${student.name}`,
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    try {
        const singleBackup = {
            isSingleStudentBackup: true,
            student: student,
            attendance: {},
            fees: {}
        };

        // এই স্টুডেন্টের সমস্ত অ্যাটেন্ডেন্স খুঁজে বের করা
        Object.keys(attendance).forEach(date => {
            if (attendance[date] && attendance[date][studentId]) {
                if (!singleBackup.attendance[date]) singleBackup.attendance[date] = {};
                singleBackup.attendance[date][studentId] = attendance[date][studentId];
            }
        });

        // এই স্টুডেন্টের সমস্ত ফিস পেমেন্ট খুঁজে বের করা
        Object.keys(fees).forEach(month => {
            if (fees[month] && fees[month][studentId]) {
                if (!singleBackup.fees[month]) singleBackup.fees[month] = {};
                singleBackup.fees[month][studentId] = fees[month][studentId];
            }
        });

        // ফাইল তৈরি ও ডাউনলোড
        const jsonStr = JSON.stringify(singleBackup, null, 2);
        const safeName = student.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const fileName = `StudentBackup_${safeName}_${new Date().toISOString().split('T')[0]}.json`;

        if (window.showSaveFilePicker) {
            const handle = await window.showSaveFilePicker({
                suggestedName: fileName,
                types: [{ description: 'JSON Backup File', accept: { 'application/json': ['.json'] } }],
            });
            const writable = await handle.createWritable();
            await writable.write(jsonStr);
            await writable.close();
        } else {
            const blob = new Blob([jsonStr], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }

        Swal.fire('Success!', `${student.name}'s complete data has been backed up.`, 'success');
    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error(err);
            Swal.fire('Error', 'Failed to save backup.', 'error');
        }
    }
};

// --- ২. রিস্টোর করার ফাংশন ---
window.importSingleStudentData = function(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = ''; // Input রিসেট করা

    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const json = e.target.result;
            const backupData = JSON.parse(json);

            // চেক করা হচ্ছে ফাইলটি সঠিক সিঙ্গেল স্টুডেন্ট ব্যাকআপ কিনা
            if (!backupData || !backupData.isSingleStudentBackup || !backupData.student) {
                Swal.fire('Error', 'Invalid Single Student Backup file.', 'error');
                return;
            }

            const studentToRestore = backupData.student;

            Swal.fire({
                title: `Restore ${studentToRestore.name}?`,
                text: "This will restore the student's profile, attendance, and fee history completely.",
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#10b981',
                cancelButtonColor: '#ef4444',
                confirmButtonText: 'Yes, Restore Now'
            }).then(async (result) => {
                if (result.isConfirmed) {
                    executeSingleRestore(backupData);
                }
            });

        } catch (err) {
            console.error("Restore Error:", err);
            Swal.fire('Error', 'Failed to read the backup file.', 'error');
        }
    };
    reader.readAsText(file);
};

// --- ৩. রিস্টোর এক্সিকিউট করা ---
window.executeSingleRestore = async function(backupData) {
    Swal.fire({ 
        title: 'Restoring Data...', 
        text: 'Please wait...',
        allowOutsideClick: false, 
        didOpen: () => { Swal.showLoading(); } 
    });

    try {
        const studentToRestore = backupData.student;
        const studentId = studentToRestore.id;
        
        const urlParams = new URLSearchParams(window.location.search);
        const targetUid = urlParams.get('manager') || DOC_ID;

        // ১. লোকাল স্টুডেন্ট লিস্টে আপডেট বা অ্যাড করা
        const existingIndex = students.findIndex(s => s.id === studentId);
        if (existingIndex > -1) {
            students[existingIndex] = studentToRestore;
        } else {
            students.push(studentToRestore);
        }

        // ফায়ারবেসে স্টুডেন্ট প্রোফাইল সেভ করা
        await db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).set(studentToRestore);

        // ২. অ্যাটেন্ডেন্স লোকাল ডেটায় মার্জ করা
        let needsDbSync = false;
        if (backupData.attendance) {
            Object.keys(backupData.attendance).forEach(date => {
                if (backupData.attendance[date][studentId]) {
                    if (!attendance[date]) attendance[date] = {};
                    attendance[date][studentId] = backupData.attendance[date][studentId];
                    needsDbSync = true;
                }
            });
        }

        // ৩. ফিস (Fees) লোকাল ডেটায় মার্জ করা
        if (backupData.fees) {
            Object.keys(backupData.fees).forEach(month => {
                if (backupData.fees[month][studentId]) {
                    if (!fees[month]) fees[month] = {};
                    fees[month][studentId] = backupData.fees[month][studentId];
                    needsDbSync = true;
                }
            });
        }

        // ৪. ফায়ারবেসের মূল ডকুমেন্টে অ্যাটেন্ডেন্স ও ফিস সেভ করা
        if (needsDbSync) {
            const updates = {};
            if (backupData.attendance) updates.attendance = attendance;
            if (backupData.fees) updates.fees = fees;
            await db.collection(COLLECTION_NAME).doc(targetUid).update(updates);
        }

        // ৫. পুরো অ্যাপ রিফ্রেশ করা যাতে ডেটাগুলো টেবিলে চলে আসে
        loadAllData(); 

        Swal.fire('Restored!', `${studentToRestore.name}'s total data has been successfully restored.`, 'success');

    } catch (error) {
        console.error(error);
        Swal.fire('Error', 'Failed to restore student completely. Check internet connection.', 'error');
    }
};
function sendGeneralMsg(type, studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    // স্টুডেন্টের নিজস্ব পোর্টাল লিঙ্ক তৈরি করা হচ্ছে
    const baseUrl = window.location.origin + window.location.pathname;
    const portalLink = `${baseUrl}?student=${student.id}&manager=${DOC_ID}`;

    let msgBody = '';

    // 🟢 চেক করা হচ্ছে স্টুডেন্ট Active নাকি Inactive
    if (window.isStudentCurrentlyActive(student)) {
        // Active স্টুডেন্টদের জন্য পোর্টাল লিংক সহ মেসেজ
        msgBody = `Hello ${student.name},\n\nHope you are doing well and enjoying your ${student.class || 'Music'} classes! 🎵\n\nYou can check your Attendance, Fees, and Study Materials anytime from your Student Portal here:\n${portalLink}\n\nKeep practicing regularly!\n\nRegards,\nSrikanta Banerjee\n(Guitar, Bass Guitar, Piano, Keyboard, Violin, Mandolin Classes)`;
    } else {
        // 🟢 Inactive স্টুডেন্টদের জন্য আপনার দেওয়া নতুন মেসেজ
        msgBody = `Hello ${student.name},\n\nHope you are doing well. Just connecting regarding the music classes updates.\n\nFrom Srikanta Banerjee\n(Guitar, Bass Guitar, Piano, Keyboard, Violin, Mandolin Classes.)`;
    }
    
    // ... ওপরের msgBody তৈরির কোড ঠিক থাকবে ...
    
    if (type === 'mail') {
        const mailSubject = window.isStudentCurrentlyActive(student) ? "Update from Music Class" : "Connecting regarding music classes";
        window.open(`mailto:${student.email}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(msgBody)}`, '_self');
    } else {
        // 🟢 মাস্টার ফাংশন কল করা হলো
        window.choosePhoneAndSend(student, type, msgBody);
    }
}

function openEditStudentModal(id) {
    const student = students.find(s => s.id === id);
    if (!student) return;
    
    document.getElementById('editStudentId').value = student.id;
    document.getElementById('editStudentName').value = student.name;
    document.getElementById('editStudentClass').value = student.class || '';
    document.getElementById('editStudentDay').value = student.class_day || '';
    document.getElementById('editStudentTime').value = student.class_time || '';
    document.getElementById('editStudentFee').value = student.fee_amount || DEFAULT_FEE;
    
    // 🟢 NEW: Edit ফর্মে Monthly/Per Class লোড করা
    const editFeeTypeEl = document.getElementById('editStudentFeeType');
    if (editFeeTypeEl) {
        editFeeTypeEl.value = student.fee_type || 'monthly';
    }

    document.getElementById('editPhone').value = student.phone || '';
    if (document.getElementById('editStudentGender')) {
    document.getElementById('editStudentGender').value = student.gender || '';
}
if (document.getElementById('editStudentNote')) {
    document.getElementById('editStudentNote').value = student.note || '';
}
    if (document.getElementById('editAltPhone')) document.getElementById('editAltPhone').value = student.altPhone || ''; // 🟢 NEW
    document.getElementById('editGuardianName').value = student.guardian || '';
    document.getElementById('editStudentEmail').value = student.email || '';
    document.getElementById('editAddress').value = student.address || '';
    if (document.getElementById('editStudentNote')) {
        document.getElementById('editStudentNote').value = student.note || '';
    }
    document.getElementById('editStudentDOB').value = student.dob || '';
    document.getElementById('editAllowProfile').checked = student.allow_profile_view !== false; 
    
    const practiceLogCheckbox = document.getElementById('editAllowPracticeLog');
    if(practiceLogCheckbox) {
        practiceLogCheckbox.checked = student.allow_practice_log !== false; 
    }
    
    const photoPreview = document.getElementById('editPhotoPreview');
    if (student.photo) {
        photoPreview.src = student.photo;
        currentEditPhotoBase64 = student.photo;
    } else {
        photoPreview.src = 'https://via.placeholder.com/100?text=No+Photo';
        currentEditPhotoBase64 = null;
    }
    isPhotoDeletedInEdit = false;

    document.getElementById('editStudentModal').style.display = 'flex';
}

async function saveStudentChanges() {
    const id = parseInt(document.getElementById('editStudentId').value);
    const studentIndex = students.findIndex(s => s.id === id);
    if (studentIndex === -1) return;

    const name = document.getElementById('editStudentName').value;
    if (name.trim() === '') {
        Swal.fire('Error', 'Name is required.', 'error');
        return;
    }

    const className = document.getElementById('editStudentClass').value;
    const day = document.getElementById('editStudentDay').value;
    const time = document.getElementById('editStudentTime').value;
    const fee = parseFloat(document.getElementById('editStudentFee').value) || DEFAULT_FEE;
    
    // 🟢 NEW: এডিট করার সময় Fee Type আপডেট করা
    let feeType = 'monthly';
    const editFeeTypeEl = document.getElementById('editStudentFeeType');
    if (editFeeTypeEl) {
        feeType = editFeeTypeEl.value;
    }

    const phone = document.getElementById('editPhone').value;
    const altPhone = document.getElementById('editAltPhone') ? document.getElementById('editAltPhone').value : ''; // 🟢 NEW
    const guardian = document.getElementById('editGuardianName').value;
    const email = document.getElementById('editStudentEmail').value;
    const address = document.getElementById('editAddress').value;
    const dob = document.getElementById('editStudentDOB').value;
    const gender = document.getElementById('editStudentGender')
    ? document.getElementById('editStudentGender').value
    : (students[studentIndex].gender || '');
    const note = document.getElementById('editStudentNote')
        ? document.getElementById('editStudentNote').value.trim()
        : (students[studentIndex].note || '');
    const allowProfile = document.getElementById('editAllowProfile').checked;
    
    let allowPracticeLog = true;
    const practiceLogCheckbox = document.getElementById('editAllowPracticeLog');
    if (practiceLogCheckbox) {
        allowPracticeLog = practiceLogCheckbox.checked;
    }

    let finalPhoto = students[studentIndex].photo;
    if (isPhotoDeletedInEdit) {
        finalPhoto = null;
    } else if (currentEditPhotoBase64) {
        finalPhoto = currentEditPhotoBase64;
    }

    students[studentIndex] = {
        ...students[studentIndex],
        name, class: className, class_day: day, class_time: time,
        fee_amount: fee, fee_type: feeType, phone, altPhone: altPhone, guardian, email, address, dob, gender, note,
        photo: finalPhoto,
        allow_profile_view: allowProfile,
        allow_practice_log: allowPracticeLog
    };

    closeModal('editStudentModal');
    loadAllData();
    Swal.fire('Success', 'Student updated successfully!', 'success');

    const user = firebase.auth().currentUser;
    if (user) {
        db.collection(COLLECTION_NAME).doc(user.uid).collection('students').doc(String(id)).set(students[studentIndex], { merge: true })
        .catch(e => console.log("Offline sync pending"));
    }
}
// ------------------------------------------
// 🟢 NEW: Student Portal QR Code Viewer Function
window.showStudentPortalQR = function(studentId) {
    const urlParams = new URLSearchParams(window.location.search);
    const managerUid = urlParams.get('manager');
    const baseUrl = window.location.origin + window.location.pathname;
    
    // QR কোডের ভেতরে থাকা টেক্সট/লিঙ্ক
    const qrText = `${baseUrl}?student=${studentId}&manager=${managerUid}`;
    
    // QR ছবি তৈরি করা
    const qr = new QRious({ value: qrText, size: 250, level: 'H' });
    const qrImg = qr.toDataURL();
    
    Swal.fire({
        title: 'My QR Code',
        html: `
            <p style="font-size:13px; color:gray; margin-bottom: 15px;">Show this to your teacher for quick attendance.</p>
            <div style="background: #f8fafc; padding: 15px; display: inline-block; border-radius: 16px; border: 2px dashed #cbd5e1;">
                <img src="${qrImg}" style="width: 200px; height: 200px; border-radius: 8px; pointer-events: none;">
            </div>
        `,
        showCloseButton: true,
        showConfirmButton: true,
        allowOutsideClick: false,
        allowEscapeKey: false,
        confirmButtonText: 'Close',
        confirmButtonColor: '#ef4444' // 🟢 Fixed Syntax Error Here
    });
};
// ==========================================
// 🟢 ACCESSORIES SALES FINAL LOGIC
// ==========================================

let salesDataArray = [];
let tempSalesActiveStudents = [];

window.fetchSalesData = async function() {
    let yearInput = document.getElementById('salesYearFilter');
    // যদি ইনপুট বক্স থাকে এবং ফাঁকা থাকে, তবে বর্তমান সাল বসাবে
    if (yearInput && !yearInput.value && yearInput.tagName.toLowerCase() === 'input') {
        yearInput.value = new Date().getFullYear();
    }
    const year = yearInput ? yearInput.value : new Date().getFullYear().toString();

    const user = firebase.auth().currentUser;
    if (user) {
        try {
            if (year === 'Lifetime') {
                // Lifetime সিলেক্ট করলে সব সালের সেলস একসাথে আনবে
                const snap = await db.collection(COLLECTION_NAME).doc(user.uid).collection('accessory_sales').get();
                salesDataArray = [];
                snap.forEach(doc => {
                    if (doc.data().records) {
                        salesDataArray = salesDataArray.concat(doc.data().records);
                    }
                });
            } else {
                // নির্দিষ্ট সালের সেলস আনবে
                const doc = await db.collection(COLLECTION_NAME).doc(user.uid).collection('accessory_sales').doc(String(year)).get();
                if (doc.exists) {
                    salesDataArray = doc.data().records || [];
                } else {
                    salesDataArray = [];
                }
            }
            // তারিখ অনুযায়ী সাজানো
            salesDataArray.sort((a,b) => new Date(b.date) - new Date(a.date));
        } catch(e) { console.error("Error fetching sales:", e); }
    }
    window.renderSalesUI();
};

window.syncSalesToFirebase = function() {
    const user = firebase.auth().currentUser;
    if (user) {
        // সাল অনুযায়ী সেলস আলাদা করে ফায়ারবেসে সেভ করা হচ্ছে
        let salesByYear = {};
        salesDataArray.forEach(s => {
            const y = new Date(s.date).getFullYear().toString();
            if(!salesByYear[y]) salesByYear[y] = [];
            salesByYear[y].push(s);
        });

        Object.keys(salesByYear).forEach(y => {
            db.collection(COLLECTION_NAME).doc(user.uid).collection('accessory_sales').doc(y).set({
                records: salesByYear[y]
            }).catch(e => console.error("Sales Sync failed", e));
        });
    }
};

window.openSaleStudentSelector = function() {
    tempSalesActiveStudents = students.filter(s => window.isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));
    let listHtml = window.generateSaleStudentListHtml(tempSalesActiveStudents);

    Swal.fire({
        title: 'Select Customer',
        html: `
            <button onclick="window.selectOutsiderCustomer()" style="width:100%; padding:12px; background:var(--primary); color:white; border:none; border-radius:8px; margin-bottom:15px; font-weight:bold; cursor:pointer; font-size:14px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                <i class="fas fa-user-plus"></i> Outside Customer / Guest
            </button>
            <div style="text-align:center; color:var(--text-muted); margin-bottom:10px; font-size:12px; font-weight:bold;">--- OR SELECT STUDENT ---</div>
            <input type="text" id="swal-search-sale-student" class="swal2-input" placeholder="🔍 Search by name or ID..." style="width: 100%; margin: 0 0 10px 0; font-size: 14px; box-sizing: border-box;" onkeyup="window.filterSaleStudentList()">
            <div id="sale-student-list" style="width:100%; max-height: 230px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 8px; background: var(--bg-card); text-align:left;">
                ${listHtml}
            </div>
        `,
        showConfirmButton: false,
        showCancelButton: true,
        cancelButtonText: 'Close',
        cancelButtonColor: '#ef4444'
    });
};

window.selectOutsiderCustomer = async function() {
    Swal.close();
    
    // 🟢 আগে থেকে মেমরিতে ডেটা আছে কিনা চেক করা (এডিটের সময় থাকবে)
    let existName = '', existPhone = '', existAddr = '';
    try {
        const gDataStr = document.getElementById('saleSelectedName').dataset.guestData;
        if(gDataStr) {
            const gData = JSON.parse(gDataStr);
            existName = gData.name || '';
            existPhone = gData.phone || '';
            existAddr = gData.address || '';
        }
    } catch(e) {}

    const { value: guestInfo } = await Swal.fire({
        title: 'Customer Details',
        html: `
            <input id="swal-guest-name" class="swal2-input" placeholder="Customer Name *" value="${existName}" style="font-size:14px; margin-bottom:10px;">
            <input id="swal-guest-phone" class="swal2-input" type="tel" placeholder="Phone Number (Optional)" value="${existPhone}" style="font-size:14px; margin-bottom:10px;">
            <input id="swal-guest-address" class="swal2-input" placeholder="Address (Optional)" value="${existAddr}" style="font-size:14px; margin-top:0;">
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: existName ? 'Update Info' : 'Add Customer',
        confirmButtonColor: 'var(--success)',
        cancelButtonColor: '#ef4444',
        preConfirm: () => {
            const name = document.getElementById('swal-guest-name').value.trim();
            const phone = document.getElementById('swal-guest-phone').value.trim();
            const address = document.getElementById('swal-guest-address').value.trim();
            if (!name) {
                Swal.showValidationMessage('Name is required!');
                return false;
            }
            return { name, phone, address };
        }
    });

    if (guestInfo) {
        document.getElementById('saleStudentId').value = 'guest'; 
        document.getElementById('saleSelectedName').dataset.guestData = JSON.stringify(guestInfo); 
        
        const nameEl = document.getElementById('saleSelectedName');
        nameEl.innerHTML = `${guestInfo.name} <span style="font-size:10px; background:#ef4444; color:white; padding:2px 6px; border-radius:4px; margin-left:5px;">Guest</span>`;
        nameEl.style.color = "var(--text-main)";
        
        document.getElementById('saleSelectedPhoto').src = 'https://via.placeholder.com/40?text=G';
        document.getElementById('saleSelectedPhoto').style.display = 'block';
    }
};
window.generateSaleStudentListHtml = function(studentsList) {
    let html = '';
    studentsList.forEach(s => {
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        const safeName = s.name.replace(/'/g, "\\'");
        html += `
            <div onclick="window.selectStudentForSale(${s.id}, '${safeName}', '${photoSrc}')" style="display:flex; align-items:center; padding: 12px; border-bottom: 1px solid var(--border-color); cursor:pointer; transition: background 0.2s; background: var(--bg-card);">
                <img src="${photoSrc}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 2px solid #e2e8f0; margin-right: 15px; flex-shrink: 0;">
                <div style="flex-grow: 1;">
                    <div style="font-weight: 700; font-size: 14px; color: var(--text-main);">${s.name}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">${s.class || 'N/A'} | ID: ${s.serial_no}</div>
                </div>
            </div>
        `;
    });
    if(studentsList.length === 0) html = `<div style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 13px;">No student found</div>`;
    return html;
};

window.filterSaleStudentList = function() {
    const input = document.getElementById('swal-search-sale-student');
    if(!input) return;
    const filter = input.value.toUpperCase();
    const listContainer = document.getElementById('sale-student-list');
    
    const filtered = tempSalesActiveStudents.filter(s => {
        const text = `${s.name} ${s.serial_no} ${s.class || ''}`.toUpperCase();
        return text.indexOf(filter) > -1;
    });
    listContainer.innerHTML = window.generateSaleStudentListHtml(filtered);
};

window.selectStudentForSale = function(id, name, photoUrl) {
    document.getElementById('saleStudentId').value = id;
    
    const nameEl = document.getElementById('saleSelectedName');
    nameEl.textContent = name;
    nameEl.style.color = "var(--text-main)";
    
    const imgEl = document.getElementById('saleSelectedPhoto');
    imgEl.src = photoUrl;
    imgEl.style.display = 'block';

    Swal.close();
};

window.calculateSaleDue = function() {
    let cartTotal = 0;
    window.saleCart.forEach(item => cartTotal += item.price);
    
    // 🟢 Discount Calculation
    const discVal = document.getElementById('saleDiscount')?.value;
    const discount = discVal ? parseFloat(discVal) : 0;
    const finalPayable = cartTotal - discount;
    
    // 🟢 NEW: Check if Edit Form is open and calculate total paid from installments
    let paid = 0;
    const isEditing = document.getElementById('dynamicEditInstallmentContainer');
    if (isEditing && window.tempEditInstallments) {
        // এডিট মোডে থাকলে সব কিস্তির যোগফল নেবে
        window.tempEditInstallments.forEach(hist => {
            paid += parseFloat(hist.amount) || 0;
        });
    } else {
        // নতুন সেলের সময় সাধারণ ইনপুট নেবে
        const paidVal = document.getElementById('amountPaid')?.value;
        paid = paidVal === '' ? 0 : parseFloat(paidVal);
    }

    const due = finalPayable - paid;
    
    const display = document.getElementById('saleDueDisplay');
    if(display) {
        if (window.saleCart.length === 0) {
            display.innerHTML = `Due: <span style="color:var(--success);">₹0</span>`;
            display.style.background = 'rgba(16, 185, 129, 0.1)';
        } 
        else if (due > 0) {
            display.innerHTML = `<span style="font-size:11px; color:var(--text-muted);">Bill: ₹${cartTotal} | Dis: ₹${discount}</span><br>Current Due: <span style="color:var(--danger); font-size:16px;">₹${due}</span>`;
            display.style.background = 'rgba(239, 68, 68, 0.1)';
        } 
        else if (due < 0) {
            display.innerHTML = `<span style="font-size:11px; color:var(--text-muted);">Bill: ₹${cartTotal} | Dis: ₹${discount}</span><br>Return Change: <span style="color:var(--warning); font-size:16px;">₹${Math.abs(due)}</span>`;
            display.style.background = 'rgba(245, 158, 11, 0.1)';
        } 
        else {
            display.innerHTML = `<span style="font-size:11px; color:var(--text-muted);">Bill: ₹${cartTotal} | Dis: ₹${discount}</span><br>Current Due: <span style="color:var(--success); font-size:16px;">₹0 (Fully Paid)</span>`;
            display.style.background = 'rgba(16, 185, 129, 0.1)';
        }
    }
};

window.renderCart = function() {
    const container = document.getElementById('saleCartContainer');
    const list = document.getElementById('saleCartList');
    const totalSpan = document.getElementById('cartTotalPrice');

    if (window.saleCart.length === 0) {
        if(container) container.style.display = 'none';
        if(totalSpan) totalSpan.textContent = '0';
        window.calculateSaleDue();
        return;
    }

    if(list) list.innerHTML = '';
    let grandTotal = 0;

    window.saleCart.forEach((item, index) => {
        grandTotal += item.price;
        if(list) {
            list.innerHTML += `
                <li style="display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px dashed var(--border-color);">
                    <span><b>${item.name}</b> (x${item.qty})</span>
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span style="font-weight: 600;">₹${item.price}</span>
                        <button onclick="window.removeFromCart(${index})" style="background: none; border: none; color: var(--danger); cursor: pointer;"><i class="fas fa-times"></i></button>
                    </div>
                </li>
            `;
        }
    });

    if(totalSpan) totalSpan.textContent = grandTotal;
    if(container) container.style.display = 'block';
    
    window.calculateSaleDue(); // কার্ট আপডেট হলে ডিউ-ও আপডেট হবে
};

window.addAccessoryDueToStudent = function(studentId, saleId, item, due) {
    let student = students.find(s => s.id == studentId);
    if(!student) return;
    if(!student.unpaid_accessories) student.unpaid_accessories = [];
    student.unpaid_accessories = student.unpaid_accessories.filter(a => a.saleId !== saleId);
    if (due > 0) student.unpaid_accessories.push({ saleId, item, due });
    const user = firebase.auth().currentUser;
    if(user) {
        db.collection(COLLECTION_NAME).doc(user.uid).collection('students').doc(String(studentId)).update({
            unpaid_accessories: student.unpaid_accessories
        }).catch(e=>{});
    }
};

window.removeAccessoryDueFromStudent = function(studentId, saleId) {
    let student = students.find(s => s.id == studentId);
    if(!student || !student.unpaid_accessories) return;
    student.unpaid_accessories = student.unpaid_accessories.filter(a => a.saleId !== saleId);
    const user = firebase.auth().currentUser;
    if(user) {
        db.collection(COLLECTION_NAME).doc(user.uid).collection('students').doc(String(studentId)).update({
            unpaid_accessories: student.unpaid_accessories
        }).catch(e=>{});
    }
};

// 🟢 আপডেটেড: সেল হিস্ট্রি ডিলিট করার ফাংশন (ডিলিট করলে স্টক ফেরত আসবে)
window.deleteSaleRecord = function(saleId) {
    Swal.fire({
        title: 'Delete Record?',
        text: "This will permanently remove the sales record and RESTORE the items back to stock.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, delete & restore stock!'
    }).then((result) => {
        if (result.isConfirmed) {
            const sale = salesDataArray.find(s => s.id === saleId);
            
            if (sale) {
                window.removeAccessoryDueFromStudent(sale.studentId, saleId); 
                
                // 🟢 নতুন লজিক: সেল হওয়া প্রোডাক্টগুলো স্টকে ফেরত আনা হচ্ছে
                let stockUpdated = false;
                
                // যদি কার্ট সিস্টেমে সেল হয়ে থাকে (একাধিক প্রোডাক্ট)
                if (sale.cart && sale.cart.length > 0) {
                    sale.cart.forEach(cartItem => {
                        const stockItem = window.stockInventory.find(i => i.name.toLowerCase() === cartItem.name.toLowerCase());
                        if (stockItem) {
                            stockItem.qty += cartItem.qty; // স্টক বাড়িয়ে দেওয়া হলো
                            stockUpdated = true;
                        }
                    });
                } else {
                    // যদি পুরনো সিঙ্গেল আইটেম সেল হয়ে থাকে
                    const match = sale.item.match(/(.*)\s+\(x(\d+)\)$/);
                    let itemName = sale.item;
                    let itemQty = 1;
                    
                    if (match) {
                        itemName = match[1].trim();
                        itemQty = parseInt(match[2]);
                    }
                    
                    const stockItem = window.stockInventory.find(i => i.name.toLowerCase() === itemName.toLowerCase());
                    if (stockItem) {
                        stockItem.qty += itemQty; // স্টক বাড়িয়ে দেওয়া হলো
                        stockUpdated = true;
                    }
                }

                // যদি স্টক আপডেট হয়, তবে ডেটাবেস এবং টেবিল রিফ্রেশ করা
                if (stockUpdated) {
                    dbSet('stockData', window.stockInventory).catch(e=>{}); 
                    window.renderStockTable(); 
                    window.renderInventoryDropdown();
                }
            }
            
            // সেল লিস্ট থেকে রেকর্ড ডিলিট করা
            salesDataArray = salesDataArray.filter(s => s.id !== saleId);
            window.renderSalesUI();
            
            // ফায়ারবেসে সিঙ্ক করা
            const currentYear = document.getElementById('salesYearFilter').value;
            window.syncSalesToFirebase();
            
            Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Deleted & Stock Restored!', showConfirmButton: false, timer: 2000});
        }
    });
};



// ==========================================
// 🟢 UPDATED SALES HISTORY RENDER
// ==========================================
window.renderSalesUI = function() {
    const list = document.getElementById('salesList');
    if(!list) return;
    list.innerHTML = '';
    
    const searchInput = document.getElementById('searchSalesHistoryInput');
    const filterText = searchInput ? searchInput.value.toLowerCase().trim() : '';
    let yearFilter = document.getElementById('salesYearFilter');
    let monthFilter = document.getElementById('salesMonthFilter');

    if (yearFilter && yearFilter.tagName.toLowerCase() === 'input') {
        const parent = yearFilter.parentNode;
        const newYearSelect = document.createElement('select');
        newYearSelect.id = 'salesYearFilter';
        newYearSelect.style.cssText = "padding: 5px 8px; border-radius: 6px; border: 1px solid var(--border-color); font-size: 13px; font-weight: bold; background: var(--bg-input); color: var(--text-main); outline: none; cursor: pointer;";
        
        const currentY = new Date().getFullYear();
        newYearSelect.innerHTML = `
            <option value="Lifetime">Lifetime</option>
            <option value="${currentY-1}">${currentY-1}</option>
            <option value="${currentY}" selected>${currentY}</option>
            <option value="${currentY+1}">${currentY+1}</option>
        `;
        parent.replaceChild(newYearSelect, yearFilter);
        yearFilter = newYearSelect;
        yearFilter.onchange = window.fetchSalesData; 
    }

    if (!monthFilter && yearFilter) {
        monthFilter = document.createElement('select');
        monthFilter.id = 'salesMonthFilter';
        monthFilter.style.cssText = yearFilter.style.cssText;
        monthFilter.style.marginLeft = '8px';
        monthFilter.innerHTML = `
            <option value="All">Full Year</option>
            <option value="01">Jan</option><option value="02">Feb</option>
            <option value="03">Mar</option><option value="04">Apr</option>
            <option value="05">May</option><option value="06">Jun</option>
            <option value="07">Jul</option><option value="08">Aug</option>
            <option value="09">Sep</option><option value="10">Oct</option>
            <option value="11">Nov</option><option value="12">Dec</option>
        `;
        const curM = (new Date().getMonth() + 1).toString().padStart(2, '0');
        monthFilter.value = curM; 
        monthFilter.onchange = window.renderSalesUI;
        yearFilter.parentNode.insertBefore(monthFilter, yearFilter.nextSibling);
    }

    const selectedYear = yearFilter ? yearFilter.value : new Date().getFullYear().toString();
    const selectedMonth = monthFilter ? monthFilter.value : (new Date().getMonth() + 1).toString().padStart(2, '0');

    let totalDueAmount = 0;
    let dueRecords = [];
    let totalSalesAmount = 0;
    let totalProfit = 0;

    const filteredSales = salesDataArray.filter(s => {
        const sDate = new Date(s.date);
        const sYear = sDate.getFullYear().toString();
        const sMonth = (sDate.getMonth() + 1).toString().padStart(2, '0');
        
        const matchYear = (selectedYear === 'Lifetime' || sYear === selectedYear);
        const matchMonth = (selectedMonth === 'All' || sMonth === selectedMonth);
        const matchSearch = (!filterText || `${s.studentName} ${s.item}`.toLowerCase().includes(filterText));
        
        return matchYear && matchMonth && matchSearch;
    });

    filteredSales.forEach(s => {
        if (s.due > 0) {
            totalDueAmount += s.due;
            dueRecords.push(s);
        }
        
        totalSalesAmount += s.price;
        
        // 🟢 প্রফিট ক্যালকুলেশন আপডেট: Due থাকলেও প্রফিট হিসেব হবে
        let totalBuyPrice = 0;
        if (s.cart && s.cart.length > 0) {
            s.cart.forEach(cItem => { totalBuyPrice += (cItem.buyPrice || 0); });
        }
        
        // লাভ = মোট প্রাপ্ত টাকা (paid) - মোট কেনা দাম (buy price)
        totalProfit += (s.paid - totalBuyPrice);
    });

    let profitDash = document.getElementById('salesProfitDashboard');
    if (!profitDash) {
        profitDash = document.createElement('div');
        profitDash.id = 'salesProfitDashboard';
        const containerToInsert = document.querySelector('.search-bar input#searchSalesHistoryInput').parentElement.parentElement;
        containerToInsert.insertBefore(profitDash, containerToInsert.firstChild);
    }
    
    let periodText = '';
    if (selectedYear === 'Lifetime') periodText = 'Lifetime';
    else if (selectedMonth === 'All') periodText = selectedYear;
    else periodText = document.querySelector(`#salesMonthFilter option[value="${selectedMonth}"]`).text + ' ' + selectedYear;
    
    profitDash.innerHTML = `
        <div style="display: flex; gap: 10px; margin-bottom: 15px;">
            <div onclick="window.showSalesBreakdown('${selectedYear}', '${selectedMonth}')" style="flex: 1; background: linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%); padding: 15px; border-radius: 12px; border: 1px solid #7dd3fc; text-align: center; box-shadow: 0 4px 6px rgba(0,0,0,0.05); cursor:pointer;">
                <div style="font-size: 11px; color: #0284c7; font-weight: 800; text-transform: uppercase;">${periodText} Sales</div>
                <div style="font-size: 20px; font-weight: 900; color: #0369a1; margin-top: 5px;">₹${totalSalesAmount.toFixed(2)}</div>
            </div>
            <div onclick="window.showProfitBreakdown('${selectedYear}', '${selectedMonth}')" style="flex: 1; background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%); padding: 15px; border-radius: 12px; border: 1px solid #86efac; text-align: center; box-shadow: 0 4px 6px rgba(0,0,0,0.05); cursor:pointer;">
                <div style="font-size: 11px; color: #166534; font-weight: 800; text-transform: uppercase;">${periodText} Profit</div>
                <div style="font-size: 20px; font-weight: 900; color: #15803d; margin-top: 5px;">₹${totalProfit.toFixed(2)}</div>
            </div>
        </div>
    `;

    // 🟢 🟢 Unpaid Accessories ব্যানার আপডেট 
    let dueAlertContainer = document.getElementById('salesDueAlertContainer');
    if (!dueAlertContainer) {
        const searchBar = document.querySelector('.search-bar input#searchSalesHistoryInput').parentElement;
        dueAlertContainer = document.createElement('div');
        dueAlertContainer.id = 'salesDueAlertContainer';
        dueAlertContainer.style.marginBottom = '15px';
        searchBar.parentNode.insertBefore(dueAlertContainer, searchBar);
    }

    if (dueRecords.length > 0) {
        dueAlertContainer.innerHTML = `
            <button onclick="window.showSalesDuesPopup()" style="width: 100%; padding: 12px 16px; border-radius: 12px; font-size: 16px; font-weight: 800; background: #ef4444; color: white; border: none; box-shadow: 0 4px 6px rgba(239, 68, 68, 0.3); cursor: pointer; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s;">
                <span style="display:flex; align-items:center; gap:8px;"><i class="fas fa-exclamation-triangle" style="font-size:16px;"></i> Unpaid Accessories</span>
                <span style="background: white; color: #ef4444; padding: 4px 12px; border-radius: 20px; font-size: 14px; font-weight: 900;">
                    ${dueRecords.length} Dues (₹${totalDueAmount})
                </span>
            </button>
        `;
        dueAlertContainer.style.display = 'block';
    } else {
        dueAlertContainer.style.display = 'none';
    }

    if (filteredSales.length === 0) {
        list.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:15px; color:var(--text-muted); font-size:13px;">No sales found for this period.</td></tr>';
        return;
    }
    
    filteredSales.forEach(s => {
        const statusClr = s.due > 0 ? 'var(--danger)' : 'var(--success)';
        const statusBg = s.due > 0 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)';
        const dateStr = new Date(s.date).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'});
        
        let payDueBtnHtml = '';
        if (s.due > 0) {
            payDueBtnHtml = `<button class="btn-success" onclick="window.paySaleDue(${s.id})" title="Pay Due" style="width: 38px; height: 38px; padding: 0; display: flex; align-items: center; justify-content: center; background:#10b981; color:#fff; border:none; border-radius:8px; font-size:16px; box-shadow: 0 2px 4px rgba(16, 185, 129, 0.3); cursor:pointer;"><strong style="font-size:14px;">Rs</strong></button>`;
        }
        
        let itemsHtml = '';
        if (s.cart && s.cart.length > 0) {
            let itemSpans = s.cart.map(cItem => {
                const safeName = cItem.name.replace(/'/g, "\\'");
                return `<span onclick="window.openProductDetailsPopup('${safeName}', '${cItem.price}', '')" style="color:var(--text-main); font-weight:600; cursor:pointer; display:inline-block; margin-bottom:4px; margin-right:4px; background: var(--bg-input); padding: 5px 10px; border-radius: 8px; border: 1px solid var(--border-color); transition: 0.2s;">${cItem.name} (x${cItem.qty}) - ₹${cItem.price}</span>`;
            });
            itemsHtml = itemSpans.join(' ');
        } else {
            const safeName = s.item.replace(/'/g, "\\'");
            itemsHtml = `<span onclick="window.openProductDetailsPopup('${safeName}', '${s.price}', '')" style="color:var(--text-main); font-weight:600; cursor:pointer; display:inline-block; background: var(--bg-input); padding: 5px 10px; border-radius: 8px; border: 1px solid var(--border-color); transition: 0.2s;">${s.item} - ₹${s.price}</span>`;
        }

        // 🟢 Updated: Payment History UI (Added Mode and Txn/Note as per image)
        let historyHtml = '';
        if (s.paymentHistory && s.paymentHistory.length > 0) {
            historyHtml += `<div style="margin-top: 12px; border: 1px dashed var(--border-color); padding: 10px; border-radius: 8px; background: var(--bg-input);">`;
            s.paymentHistory.forEach((hist) => {
                const pDate = new Date(hist.date).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'});
                // পেমেন্ট মোড না থাকলে 'Cash' দেখাবে
                const payMode = hist.mode || 'Cash';
                let modeBadge = `<span style="font-size:10px; background:#e2e8f0; padding:2px 6px; border-radius:4px; margin-left:8px; color:#475569;">${payMode}</span>`;
                let noteLine = hist.note ? `<div style="font-size:11px; color:var(--text-muted); margin-top:4px; display: flex; align-items: center; gap: 4px;"><i class="fas fa-sticky-note" style="color: #f59e0b;"></i> ${hist.note}</div>` : '';
                
                // 🟢 Updated: Payment History UI (Without individual edit/delete buttons)
                historyHtml += `<div style="margin-bottom:8px; position:relative;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="color: var(--text-main); font-size: 13px; font-weight: 600; display:flex; align-items:center;"><i class="fas fa-check-circle" style="color:var(--success); margin-right:5px;"></i>Paid (${pDate})${modeBadge}</span>
                        <span style="font-weight:bold; color:var(--text-main); font-size: 14px;">₹${hist.amount}</span>
                    </div>
                    ${noteLine}
                </div>`;
            });
            historyHtml += `</div>`;
        }
        
        list.innerHTML += `
            <tr style="display: block; padding: 16px; margin-bottom: 15px; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--border-color); box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
                <td style="display: block; width: 100%; border: none; padding: 0;">
                    
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                        <strong onclick="window.viewBuyerProfile(${s.id})" style="font-size:18px; color:var(--primary); cursor:pointer; font-weight: 900;">${s.studentName}</strong>
                        <div style="font-size:12px; color:var(--text-muted); font-weight: 600;"><i class="far fa-calendar-alt" style="color:var(--danger);"></i> ${dateStr}</div>
                    </div>
                    
                    <div style="font-size:13px; margin-bottom: 8px; line-height: 1.5;">
                        ${itemsHtml}
                    </div>
                    
                    ${historyHtml}
                    
                    <div style="margin-top: 15px; font-size: 16px; font-weight: 900; color: var(--text-main);">
                        Total: ₹${s.price}
                    </div>

                    <div style="margin-top: 8px; font-size: 14px; font-weight: 800; color: var(--success);">
                        Paid: ₹${s.paid}
                    </div>

                    <div style="margin-top: 12px; display: ${s.due > 0 ? 'block' : 'none'};">
                        <span style="background:${statusBg}; color:${statusClr}; padding: 6px 12px; border-radius: 8px; font-size: 13px; font-weight: bold; border: 1px solid ${statusClr};">
                            Due: ₹${s.due}
                        </span>
                    </div>

                    <div class="action-buttons" style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 20px; border-top: 1px dashed var(--border-color); padding-top: 15px;">
                       ${payDueBtnHtml}
                       <button onclick="window.resendSaleReceipt(${s.id})" title="Receipt" style="width: 38px; height: 38px; padding: 0; display: flex; align-items: center; justify-content: center; background:#8b5cf6; color:#fff; border:none; border-radius:8px; font-size:16px; box-shadow: 0 2px 4px rgba(139, 92, 246, 0.3); cursor:pointer;"><i class="fas fa-file-pdf"></i></button>
                       <button onclick="window.editSaleRecord(${s.id})" title="Edit" style="width: 38px; height: 38px; padding: 0; display: flex; align-items: center; justify-content: center; background:#f59e0b; color:#fff; border:none; border-radius:8px; font-size:16px; box-shadow: 0 2px 4px rgba(245, 158, 11, 0.3); cursor:pointer;"><i class="fas fa-edit"></i></button>
                       <button onclick="window.deleteSaleRecord(${s.id})" title="Delete" style="width: 38px; height: 38px; padding: 0; display: flex; align-items: center; justify-content: center; background:#ef4444; color:#fff; border:none; border-radius:8px; font-size:16px; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.3); cursor:pointer;"><i class="fas fa-trash"></i></button>
                       <button onclick="window.sendSaleWhatsApp(${s.id})" title="WA" style="width: 38px; height: 38px; padding: 0; display: flex; align-items: center; justify-content: center; background:#25D366; color:#fff; border:none; border-radius:8px; font-size:20px; box-shadow: 0 2px 4px rgba(37, 211, 102, 0.3); cursor:pointer;"><i class="fab fa-whatsapp"></i></button>
                       <button onclick="window.sendSaleSMS(${s.id})" title="SMS" style="width: 38px; height: 38px; padding: 0; display: flex; align-items: center; justify-content: center; background:#0ea5e9; color:#fff; border:none; border-radius:8px; font-size:16px; box-shadow: 0 2px 4px rgba(14, 165, 233, 0.3); cursor:pointer;"><i class="fas fa-sms"></i></button>
                       <button onclick="window.callBuyer(${s.id})" title="Call" style="width: 38px; height: 38px; padding: 0; display: flex; align-items: center; justify-content: center; background:#059669; color:#fff; border:none; border-radius:8px; font-size:16px; box-shadow: 0 2px 4px rgba(5, 150, 105, 0.3); cursor:pointer;"><i class="fas fa-phone-alt"></i></button>
                    </div>
                </td>
            </tr>`;
    });
    if (typeof window.updateOldDuesBanner === 'function') window.updateOldDuesBanner();
};

// 🟢 NEW: Call Button Logic
window.callBuyer = function(saleId) {
    const sale = salesDataArray.find(s => s.id === saleId);
    if(!sale) return;
    
    let phone = '';
    if(sale.studentId !== 0 && sale.studentId !== 'guest') {
        const student = students.find(st => st.id == sale.studentId);
        if(student) phone = student.phone || '';
    } else {
        phone = sale.guestPhone || ''; 
    }
    
    if (!phone) {
        Swal.fire('Error', 'Customer phone number is missing!', 'error');
        return;
    }

    // সরাসরি ডায়ালারে ফোন নম্বর পাঠিয়ে দেবে
    window.location.href = `tel:${phone}`;
};

// 🟢 NEW: প্রোফাইল ভিউ ফাংশন
window.viewBuyerProfile = function(saleId) {
    const sale = salesDataArray.find(s => s.id === saleId);
    if (!sale) return;

    if (sale.studentId !== 0 && sale.studentId !== 'guest') {
        // যদি রেগুলার স্টুডেন্ট হয়
        showStudentDetails(sale.studentId);
    } else {
        // যদি গেস্ট হয়, সুন্দর একটি পপআপে দেখাবে
        Swal.fire({
            title: 'Guest Customer Details',
            html: `
                <div style="text-align:left; background:var(--bg-input); padding:15px; border-radius:10px; border:1px solid var(--border-color); line-height:1.6;">
                    <div style="font-size:16px; font-weight:bold; color:var(--text-main); margin-bottom:10px; border-bottom:1px dashed var(--border-color); padding-bottom:5px; display:flex; align-items:center; gap:8px;">
                        <i class="fas fa-user-circle" style="color:var(--primary); font-size:24px;"></i> ${sale.studentName}
                    </div>
                    <div style="color:var(--text-main); font-size:14px; display:flex; align-items:center; gap:8px;">
                        <i class="fas fa-phone-alt" style="color:#10b981; width:20px; text-align:center;"></i> <strong>Phone:</strong> ${sale.guestPhone || '<span style="color:gray;">Not provided</span>'}
                    </div>
                    <div style="color:var(--text-main); font-size:14px; margin-top:8px; display:flex; align-items:center; gap:8px;">
                        <i class="fas fa-map-marker-alt" style="color:#ef4444; width:20px; text-align:center;"></i> <strong>Address:</strong> ${sale.guestAddress || '<span style="color:gray;">Not provided</span>'}
                    </div>
                </div>
            `,
            showCloseButton: true,
            showConfirmButton: true,
            confirmButtonText: 'Close',
            confirmButtonColor: 'var(--primary)'
        });
    }
};


window.backupSalesData = async function() {
    if(salesDataArray.length === 0) {
        Swal.fire('Info', 'No sales data to backup for this year.', 'info');
        return;
    }
    
    const year = document.getElementById('salesYearFilter').value;
    const jsonStr = JSON.stringify({ year: year, records: salesDataArray }, null, 2);
    const fileName = `MusicClass_Sales_Backup_${year}.json`;

    try {
        if (window.showSaveFilePicker) {
            const handle = await window.showSaveFilePicker({
                suggestedName: fileName,
                types: [{ description: 'JSON Backup File', accept: { 'application/json': ['.json'] } }],
            });
            const writable = await handle.createWritable();
            await writable.write(jsonStr);
            await writable.close();
            Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Backup Saved Successfully!', showConfirmButton: false, timer: 2000});
        } else {
            const blob = new Blob([jsonStr], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Backup Downloaded!', showConfirmButton: false, timer: 2000});
        }
    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error(err);
            Swal.fire('Error', 'Failed to save backup file.', 'error');
        }
    }
};

window.exportSalesBackup = window.backupSalesData;

window.restoreSalesData = function(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = ''; 

    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const json = e.target.result;
            const importedData = JSON.parse(json);

            let salesRecordsToRestore = [];
            let restoreYear = document.getElementById('salesYearFilter').value || new Date().getFullYear();

            if (importedData.salesDataArray !== undefined) {
                salesRecordsToRestore = importedData.salesDataArray; 
                Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Extracting Sales from Full Backup...', showConfirmButton: false, timer: 1500 });
            } 
            else if (importedData.records && Array.isArray(importedData.records)) {
                salesRecordsToRestore = importedData.records;
                if (importedData.year) restoreYear = importedData.year;
            } 
            else {
                Swal.fire('Error', 'এই ফাইলে কোনো সেলস রেকর্ড পাওয়া যায়নি!', 'error');
                return;
            }

            Swal.fire({
                title: `Restore Sales Data?`,
                text: `This will replace your current sales records with the backup data.`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#10b981',
                cancelButtonColor: '#ef4444',
                confirmButtonText: 'Yes, Restore Only Sales'
            }).then(async (result) => {
                if (result.isConfirmed) {
                    Swal.fire({ title: 'Restoring...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

                    const yearInput = document.getElementById('salesYearFilter');
                    if(yearInput) yearInput.value = restoreYear;
                    
                    salesDataArray = salesRecordsToRestore;
                    window.syncSalesToFirebase(restoreYear);
                    window.renderSalesUI();

                    Swal.close();
                    setTimeout(() => {
                        Swal.fire({
                            title: 'Restored!',
                            text: `Sales data has been restored successfully.`,
                            icon: 'success',
                            showConfirmButton: true,
                            confirmButtonText: 'Close',
                            confirmButtonColor: '#ef4444', 
                            allowOutsideClick: false
                        });
                    }, 300);
                }
            });

        } catch (err) {
            console.error("Sales Restore Error:", err);
            Swal.fire('Error', 'Failed to read the backup file. File might be corrupted.', 'error');
        }
    };
    reader.readAsText(file);
};

// ==========================================
// 🟢 BOTTOM NAV SCROLL ARROW LOGIC
// ==========================================

window.scrollBottomNav = function(direction) {
    const nav = document.querySelector('.bottom-nav');
    if (!nav) return;
    
    const scrollAmount = nav.clientWidth * 0.5; 
    if (direction === 'left') {
        nav.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    } else {
        nav.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
    
    window.flashNavArrows(); 
};

window.arrowTimeout = null;

window.flashNavArrows = function() {
    const nav = document.querySelector('.bottom-nav');
    const leftArrow = document.getElementById('scrollArrowLeft');
    const rightArrow = document.getElementById('scrollArrowRight');
    
    if (!nav || !leftArrow || !rightArrow) return;

    if (nav.scrollLeft > 5) {
        leftArrow.style.display = 'flex';
        leftArrow.style.opacity = '0.9';
    } else {
        leftArrow.style.display = 'none';
    }

    if (Math.ceil(nav.scrollLeft + nav.clientWidth) < nav.scrollWidth - 5) {
        rightArrow.style.display = 'flex';
        rightArrow.style.opacity = '0.9';
    } else {
        rightArrow.style.display = 'none';
    }

    clearTimeout(window.arrowTimeout);
    window.arrowTimeout = setTimeout(() => {
        if(leftArrow) leftArrow.style.display = 'none';
        if(rightArrow) rightArrow.style.display = 'none';
    }, 2000); 
};

setTimeout(() => {
    const nav = document.querySelector('.bottom-nav');
    if (nav) {
        nav.addEventListener('click', window.flashNavArrows);
        nav.addEventListener('touchstart', window.flashNavArrows, {passive: true});
        nav.addEventListener('scroll', window.flashNavArrows, {passive: true}); 
    }
}, 500);

// ==========================================
// 🟢 STOCK MANAGEMENT LOGIC (ADD, EDIT, DELETE)
// ==========================================

window.stockInventory = [];


window.deleteStockItem = async function(id) {
    Swal.fire({
        title: 'Delete Item?',
        text: "Are you sure you want to remove this item from stock?",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, delete it'
    }).then(async (result) => {
        if (result.isConfirmed) {
            window.stockInventory = window.stockInventory.filter(i => i.id !== id);
            window.renderStockTable();
            window.renderInventoryDropdown();
            await dbSet('stockData', window.stockInventory);
            Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Deleted!', showConfirmButton: false, timer: 1500});
        }
    });
};



window.renderInventoryDropdown = function() {
    const datalist = document.getElementById('stockDataList');
    if(!datalist) return;
    datalist.innerHTML = '';
    window.stockInventory.forEach(item => {
        const option = document.createElement('option');
        option.value = item.name;
        datalist.appendChild(option);
    });
};

window.currentUnitPrice = 0; 
window.saleCart = []; 

window.autoFillItemPrice = function() {
    const inputName = document.getElementById('itemName').value.trim();
    const item = window.stockInventory.find(i => i.name.toLowerCase() === inputName.toLowerCase());
    
    if (item) {
        window.currentUnitPrice = item.price; 
        const qty = parseInt(document.getElementById('saleQty').value) || 1;
        document.getElementById('itemPrice').value = window.currentUnitPrice * qty;
    } else {
        // 🟢 ম্যাজিক ফিক্স: স্টক না মিললে দামের ঘর আর ফাঁকা (Clear) করবে না।
        window.currentUnitPrice = 0;
    }
};

window.updateSalePriceCalc = function() {
    const qty = parseInt(document.getElementById('saleQty').value) || 1;
    // শুধুমাত্র স্টকের আইটেম সিলেক্ট করা থাকলেই অটোমেটিক দাম গুণ করবে।
    if (window.currentUnitPrice > 0) {
        document.getElementById('itemPrice').value = window.currentUnitPrice * qty;
    }
};

// 🟢 আপডেটেড: কার্টে প্রোডাক্ট অ্যাড করার ফাংশন (স্টক ০ হলে অ্যাড হবে না)
window.addToCart = function() {
    const name = document.getElementById('itemName').value.trim();
    const qty = parseInt(document.getElementById('saleQty').value) || 1;
    const totalItemPrice = parseFloat(document.getElementById('itemPrice').value);

    // নাম বা দাম না থাকলে ওয়ার্নিং দেবে
    if (!name || isNaN(totalItemPrice) || qty < 1) {
        Swal.fire({toast: true, position: 'top', icon: 'error', title: 'Enter item name and price!', showConfirmButton: false, timer: 2000});
        return;
    }

    const stockItemCheck = window.stockInventory.find(i => i.name.toLowerCase() === name.toLowerCase());
    let buyPriceTotal = 0;
    
    if (stockItemCheck) {
        // 🟢 নতুন লজিক: স্টক ০ থাকলে বা রিকোয়েস্ট করা পরিমাণের চেয়ে স্টক কম থাকলে কার্টে অ্যাড হবে না
        if (stockItemCheck.qty <= 0) {
            Swal.fire('Out of Stock!', `"${stockItemCheck.name}" is currently out of stock. You cannot sell this item.`, 'error');
            return; // এখানেই থেমে যাবে, কার্টে অ্যাড হবে না
        } else if (stockItemCheck.qty < qty) {
            Swal.fire('Low Stock!', `You only have ${stockItemCheck.qty} pcs of "${stockItemCheck.name}" left. Please reduce the quantity.`, 'warning');
            return; // রিকোয়েস্ট করা পরিমাণ স্টকের চেয়ে বেশি হলেও অ্যাড হবে না
        }
        buyPriceTotal = (stockItemCheck.buyPrice || 0) * qty; 
    }

    // কার্টে আইটেম ঢোকানো হলো
    window.saleCart.push({ name: name, qty: qty, price: totalItemPrice, buyPrice: buyPriceTotal });
    
    // অ্যাড হওয়ার পর ইনপুট বক্সগুলো ফাঁকা করে দেওয়া হলো
    document.getElementById('itemName').value = '';
    document.getElementById('saleQty').value = '1';
    document.getElementById('itemPrice').value = '';
    window.currentUnitPrice = 0;

    window.renderCart();
};

window.renderCart = function() {
    const container = document.getElementById('saleCartContainer');
    const list = document.getElementById('saleCartList');
    const totalSpan = document.getElementById('cartTotalPrice');

    if (window.saleCart.length === 0) {
        container.style.display = 'none';
        totalSpan.textContent = '0';
        window.calculateSaleDue();
        return;
    }

    list.innerHTML = '';
    let grandTotal = 0;

    window.saleCart.forEach((item, index) => {
        grandTotal += item.price;
        list.innerHTML += `
            <li style="display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px dashed var(--border-color);">
                <span><b>${item.name}</b> (x${item.qty})</span>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-weight: 600;">₹${item.price}</span>
                    <button onclick="window.removeFromCart(${index})" style="background: none; border: none; color: var(--danger); cursor: pointer;"><i class="fas fa-times"></i></button>
                </div>
            </li>
        `;
    });

    totalSpan.textContent = grandTotal;
    container.style.display = 'block';
    window.calculateSaleDue();
};

window.removeFromCart = function(index) {
    // ১. কার্ট থেকে নির্দিষ্ট আইটেম ডিলিট করা
    window.saleCart.splice(index, 1);
    
    // ২. 🟢 ম্যাজিক ফিক্স: যদি কার্ট একদম ফাঁকা হয়ে যায়, তবে Amount Paid বক্সটিও জিরো/ফাঁকা করে দেওয়া
    if (window.saleCart.length === 0) {
        const paidInput = document.getElementById('amountPaid');
        if (paidInput) paidInput.value = '';
    }
    
    // ৩. কার্ট ও ডিউ আপডেট করা
    window.renderCart();
};

window.processSale = function() {
    let paymentMode = document.getElementById('salePaymentMode').value;
    const selectedSaleDate = document.getElementById('saleDate')?.value || window.getTodaySaleDateStr();
const txnNote = document.getElementById('saleTxnNote').value.trim();
    const sIdInput = document.getElementById('saleStudentId');
    const sId = sIdInput ? sIdInput.value : '';
    const editId = document.getElementById('editSaleId').value;
    const paid = parseFloat(document.getElementById('amountPaid').value) || 0;
    
    const discVal = document.getElementById('saleDiscount')?.value;
    const discountAmount = discVal ? parseFloat(discVal) : 0;

    if (window.saleCart.length === 0) { 
        Swal.fire({toast: true, position: 'top', icon: 'error', title: 'Cart is empty!', showConfirmButton: false, timer: 2000}); 
        return; 
    }

    let cartTotal = 0;
    let combinedNamesArray = [];
    window.saleCart.forEach(item => {
        cartTotal += item.price;
        combinedNamesArray.push(`${item.name} (x${item.qty})`);
    });

    const finalItemName = combinedNamesArray.join(', '); 
    const finalPriceAfterDiscount = cartTotal - discountAmount; 
    const due = finalPriceAfterDiscount - paid;
    if (paid <= 0) paymentMode = '';
    const currentDateStr = selectedSaleDate;
    
    let finalStudentId, finalStudentName;
    let isGuest = false;
    let guestPhone = '', guestAddress = '';

    if (editId) {
        const existingSale = salesDataArray.find(s => String(s.id) === String(editId));
        if (!existingSale) { Swal.fire('Error', 'Sale record not found!', 'error'); return; }
        
        finalStudentId = existingSale.studentId;
        finalStudentName = existingSale.studentName;
        guestPhone = existingSale.guestPhone || '';
        guestAddress = existingSale.guestAddress || '';
        if (String(finalStudentId) === '0' || finalStudentId === 'guest' || !finalStudentId) { finalStudentId = 0; isGuest = true; }
    } else {
        if (!sId || sId.trim() === '') { 
            Swal.fire({toast: true, position: 'top', icon: 'error', title: 'Select a customer!', showConfirmButton: false, timer: 2000}); return; 
        }
        if (sId === 'guest') {
            finalStudentId = 0; isGuest = true;
            try {
                const gDataStr = document.getElementById('saleSelectedName').dataset.guestData;
                const gData = gDataStr ? JSON.parse(gDataStr) : {};
                let displayFallback = document.getElementById('saleSelectedName').innerText.replace('Guest', '').trim();
                finalStudentName = gData.name || displayFallback || 'Walk-in Customer';
                guestPhone = gData.phone || '';
                guestAddress = gData.address || '';
            } catch(e) { finalStudentName = 'Walk-in Customer'; }
        } else {
            const student = students.find(s => String(s.id) === String(sId));
            if(!student) { Swal.fire('Error', 'Student not found', 'error'); return; }
            finalStudentId = student.id;
            finalStudentName = student.name;
        }
    }

    // 🟢 Payment History Array (Installment Logic)
    let paymentHistory = [];
    if (paid > 0) {
        paymentHistory.push({ date: currentDateStr, amount: paid, mode: paymentMode, note: txnNote });
    }

    const newSaleData = {
        studentId: finalStudentId, studentName: finalStudentName, 
        item: finalItemName, cart: [...window.saleCart], 
        originalPrice: cartTotal, discount: discountAmount, price: finalPriceAfterDiscount, 
        paid: paid, due: due, date: currentDateStr,
        guestPhone: guestPhone, guestAddress: guestAddress,
        paymentHistory: paymentHistory,
        paymentMode: paid > 0 ? paymentMode : '',
    txnNote: txnNote // 🟢 সেভ করা হলো
    };

    // 🟢 Final Updated: Edit Sale Logic (Saves Multiple Installments from Form)
    if (editId) {
        const index = salesDataArray.findIndex(s => String(s.id) === String(editId));
        if(index > -1) { 
            let totalPaidAfterEdit = 0;
            let combinedModes = [];
            let combinedNotes = [];

            // ফর্ম থেকে সমস্ত কিস্তি সেভ করা হচ্ছে
            window.tempEditInstallments.forEach(hist => {
                totalPaidAfterEdit += parseFloat(hist.amount) || 0;
                if (hist.mode && !combinedModes.includes(hist.mode)) combinedModes.push(hist.mode);
                if (hist.note) combinedNotes.push(hist.note);
            });

            // নতুন ডিউ ক্যালকুলেশন
            const newDue = finalPriceAfterDiscount - totalPaidAfterEdit;

            newSaleData.paid = totalPaidAfterEdit;
            newSaleData.due = newDue;
            newSaleData.paymentHistory = window.tempEditInstallments;
            newSaleData.paymentMode = combinedModes.join(', ');
            newSaleData.txnNote = combinedNotes.join(' | ');

            salesDataArray[index] = { ...salesDataArray[index], ...newSaleData }; 
        }
        if(!isGuest) window.addAccessoryDueToStudent(finalStudentId, parseInt(editId), finalItemName, newSaleData.due); 
        
        Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Sale Updated Successfully!', showConfirmButton: false, timer: 1500});
        
        // 🟢 ক্লিনআপ (সবকিছু আবার আগের মতো করা হচ্ছে)
        window.editingSaleOriginalData = null; 
        window.tempEditInstallments = [];
        const dynamicDiv = document.getElementById('dynamicEditInstallmentContainer');
        if(dynamicDiv) dynamicDiv.remove();
        document.getElementById('amountPaid').parentNode.style.display = 'flex';
        document.getElementById('salePaymentMode').parentNode.style.display = 'block';
        document.getElementById('saleTxnNote').parentNode.style.display = 'block';
        
    } else {
        const newSaleId = Date.now();
        const saleRecord = { id: newSaleId, ...newSaleData };
        salesDataArray.unshift(saleRecord);
        if(!isGuest) window.addAccessoryDueToStudent(finalStudentId, newSaleId, finalItemName, due); 
        
        let stockUpdated = false;
        window.saleCart.forEach(cartItem => {
            const stockItem = window.stockInventory.find(i => i.name.toLowerCase() === cartItem.name.toLowerCase());
            if (stockItem && stockItem.qty >= cartItem.qty) {
                stockItem.qty -= cartItem.qty; stockUpdated = true;
            }
        });
        // 🟢 এই কোডটি দিয়ে পরিবর্তন করুন:
if (stockUpdated) {
    // স্টক ০ হলেও প্রোডাক্ট ডিলিট হবে না, ০ পিস হিসেবেই লিস্টে থাকবে
    dbSet('stockData', window.stockInventory).catch(e=>{}); 
    window.renderStockTable(); 
    window.renderInventoryDropdown();
}
        setTimeout(() => window.showSaleCheckoutPopup(newSaleId), 150);
    }
    window.renderSalesUI(); window.cancelSaleEdit(); window.syncSalesToFirebase();
};

window.cancelSaleEdit = function() {
    const dynamicDiv = document.getElementById('dynamicEditInstallmentContainer');
    if(dynamicDiv) dynamicDiv.remove();
    const amtParent = document.getElementById('amountPaid').parentNode;
    if(amtParent) amtParent.style.display = 'flex';
    const sd = document.getElementById('saleDate');
    const txnInput = document.getElementById('saleTxnNote');
    if (txnInput) txnInput.value = '';
    const modeInput = document.getElementById('salePaymentMode');
    if (modeInput) modeInput.value = 'Cash';
if (sd) sd.value = window.getTodaySaleDateStr();
    const modeParent = document.getElementById('salePaymentMode')?.parentNode;
    const noteParent = document.getElementById('saleTxnNote')?.parentNode;
    if(modeParent) modeParent.style.display = 'block';
    if(noteParent) noteParent.style.display = 'block';
    document.getElementById('saleStudentId').value = '';
    const nameEl = document.getElementById('saleSelectedName');
    nameEl.textContent = '🔍 Click here to search student...';
    nameEl.style.color = 'var(--text-muted)';
    nameEl.dataset.guestData = ''; 
    document.getElementById('saleSelectedPhoto').style.display = 'none';
    document.getElementById('itemName').value = '';
    document.getElementById('saleQty').value = '1'; 
    document.getElementById('itemPrice').value = '';
    document.getElementById('amountPaid').value = '';
    if(document.getElementById('saleDiscount')) document.getElementById('saleDiscount').value = ''; // 🟢 Clear Discount
    document.getElementById('editSaleId').value = '';
    window.currentUnitPrice = 0; window.saleCart = []; window.renderCart();
    
    document.getElementById('saleProcessBtn').innerHTML = '<i class="fas fa-check-circle"></i> Checkout & Send Receipt';
    document.getElementById('saleProcessBtn').className = 'btn-primary';
    document.getElementById('saleCancelEditBtn').style.display = 'none';
};

// 🟢 Updated: Edit Sale Record (With Multi-Installment Full Editing Support)
window.editSaleRecord = function(saleId) {
    const sale = salesDataArray.find(s => String(s.id) === String(saleId));
    if(!sale) return;
    
    const sd = document.getElementById('saleDate');
if (sd) sd.value = sale.date ? String(sale.date).split('T')[0] : window.getTodaySaleDateStr();
    const sIdInput = document.getElementById('saleStudentId');
    const nameEl = document.getElementById('saleSelectedName');
    const imgEl = document.getElementById('saleSelectedPhoto');
    const isGuest = (String(sale.studentId) === '0' || sale.studentId === 'guest' || !sale.studentId);

    if (isGuest) {
        if(sIdInput) sIdInput.value = 'guest';
        const gName = sale.studentName || 'Walk-in Customer';
        if(nameEl) {
            nameEl.dataset.guestData = JSON.stringify({name: gName, phone: sale.guestPhone || '', address: sale.guestAddress || ''});
            nameEl.innerHTML = `<span style="color: var(--text-main); font-weight: bold;">${gName}</span> <span style="font-size:10px; background:#ef4444; color:white; padding:2px 6px; border-radius:4px; margin-left:5px; vertical-align: middle;">Guest</span>`;
        }
        if(imgEl) { imgEl.src = 'https://via.placeholder.com/40?text=G'; imgEl.style.display = 'block'; }
    } else {
        const student = students.find(st => String(st.id) === String(sale.studentId));
        if(student) {
            if(sIdInput) sIdInput.value = student.id;
            if(nameEl) { nameEl.textContent = student.name; nameEl.style.color = "var(--text-main)"; nameEl.dataset.guestData = ''; }
            if(imgEl) { imgEl.src = student.photo || 'https://via.placeholder.com/35?text=S'; imgEl.style.display = 'block'; }
        }
    }

    if (sale.cart && Array.isArray(sale.cart)) { window.saleCart = [...sale.cart]; } 
    else {
        let extractedName = sale.item; let extractedQty = 1;
        const match = sale.item.match(/(.*)\s+\(x(\d+)\)$/);
        if (match) { extractedName = match[1]; extractedQty = parseInt(match[2]); }
        window.saleCart = [{ name: extractedName, qty: extractedQty, price: sale.originalPrice || sale.price }];
    }
    
    window.renderCart();
    
    const discInput = document.getElementById('saleDiscount');
    if(discInput) discInput.value = sale.discount || '';

    const editIdInput = document.getElementById('editSaleId');
    if(editIdInput) editIdInput.value = sale.id;

    // 🟢 পুরো এডিট ডেটা ব্যাকগ্রাউন্ডে সেভ রাখা হচ্ছে
    window.editingSaleOriginalData = JSON.parse(JSON.stringify(sale)); 
    window.tempEditInstallments = sale.paymentHistory ? JSON.parse(JSON.stringify(sale.paymentHistory)) : [];

    // 🟢 আগের অ্যামাউন্ট বক্সগুলো সরিয়ে নতুন করে ডাইনামিক হিস্ট্রি বক্স আনা হচ্ছে
    window.renderEditInstallmentsUI();

    const btn = document.getElementById('saleProcessBtn');
    if(btn) { btn.innerHTML = '<i class="fas fa-save"></i> Update Sale'; btn.className = 'btn-warning'; }
    const cancelBtn = document.getElementById('saleCancelEditBtn');
    if(cancelBtn) cancelBtn.style.display = 'block';
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.generateSalePDF = async function(sale, student) {
    Swal.fire({ title: 'Generating Receipt...', allowOutsideClick: false,
allowEscapeKey: false, didOpen: () => { Swal.showLoading(); } });
    const { jsPDF } = window.jspdf;
    
    let estLines = 0;
    if (sale.cart && Array.isArray(sale.cart)) { sale.cart.forEach(item => { estLines += Math.ceil(item.name.length / 25); }); } 
    else { estLines = Math.ceil(sale.item.length / 25); }
    
    const historyLines = (sale.paymentHistory && sale.paymentHistory.length > 0) ? sale.paymentHistory.length : 0;
    
    // 🟢 Note এর জন্য PDF এর উচ্চতা (Height) একটু বড় করা হলো
    const pageHeight = Math.max(148, 120 + (estLines * 6) + (historyLines * 6) + (sale.discount > 0 ? 15 : 0) + (sale.txnNote ? 12 : 5)); 
    
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [105, pageHeight] });

    if (typeof instituteLogo !== 'undefined' && instituteLogo) {
        doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.08 }));
        doc.addImage(instituteLogo, 'JPEG', 12.5, (pageHeight/2)-40, 80, 80); doc.restoreGraphicsState();
    }

    doc.setDrawColor(0); doc.setLineWidth(0.5); doc.rect(5, 5, 95, pageHeight - 10);
    let y = 15;

    if (typeof instituteLogo !== 'undefined' && instituteLogo) { doc.addImage(instituteLogo, 'JPEG', 42.5, 8, 20, 20); y = 32; }

    doc.setFontSize(12); doc.setFont("helvetica", "bold");
    const titleLines = doc.splitTextToSize(typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes', 90);
    doc.text(titleLines, 52.5, y, {align: "center"});
    y += (titleLines.length * 5) + 2;

    doc.setFontSize(10); doc.setFont("helvetica", "normal");
    doc.text("ACCESSORIES MONEY RECEIPT", 52.5, y, {align: "center"});
    doc.setLineWidth(0.2); doc.line(25, y+1, 80, y+1); y += 8; 

    doc.setFontSize(9);
    doc.text(`Date:`, 12, y); doc.setFont("helvetica", "bold"); doc.text(`${new Date(sale.date).toLocaleDateString('en-IN')}`, 32, y); doc.setFont("helvetica", "normal"); y += 6;
    
    doc.text(`Student:`, 12, y); doc.setFont("helvetica", "bold"); 
    const nameLines = doc.splitTextToSize(student.name, 60);
    doc.text(nameLines, 32, y); doc.setFont("helvetica", "normal"); y += (nameLines.length * 4) + 4;

    doc.setFillColor(240, 240, 240); doc.rect(10, y, 85, 6, 'F');
    doc.setFont("helvetica", "bold");
    doc.text(`Item Name`, 12, y+4); doc.text(`Qty`, 65, y+4); doc.text(`Price`, 80, y+4);
    doc.setFont("helvetica", "normal"); y += 10;

    if (sale.cart && Array.isArray(sale.cart)) {
        sale.cart.forEach(item => {
            const itemLines = doc.splitTextToSize(item.name, 50); 
            doc.text(itemLines, 12, y); doc.text(`x${item.qty}`, 65, y); doc.text(`Rs.${item.price}`, 80, y); 
            y += (itemLines.length * 4) + 3; 
        });
    } else {
        const itemLines = doc.splitTextToSize(sale.item, 50);
        doc.text(itemLines, 12, y); doc.text(`Rs.${sale.originalPrice || sale.price}`, 80, y); y += (itemLines.length * 4) + 3;
    }
    
    doc.line(10, y, 95, y); y += 6;

    doc.setFont("helvetica", "bold");
    const origP = sale.originalPrice || sale.price;
    doc.text(`Sub Total:`, 45, y); doc.text(`Rs. ${origP}/-`, 75, y); y += 6;
    
    if(sale.discount > 0) {
        doc.setTextColor(0, 102, 204); 
        doc.text(`Discount:`, 45, y); doc.text(`- Rs. ${sale.discount}/-`, 75, y); y += 6;
        doc.setTextColor(0);
        doc.text(`Final Payable:`, 45, y); doc.text(`Rs. ${sale.price}/-`, 75, y); y += 6;
    }
    
    doc.setTextColor(0, 128, 0); 
    doc.text(`Total Paid:`, 45, y); doc.text(`Rs. ${sale.paid}/-`, 75, y); doc.setTextColor(0); y += 6;

    // 🟢 NEW: PDF এ Payment Mode & Note (Full Due অর্থাৎ ₹0 Paid হলে দেখাবে না)
    doc.setFontSize(8.5);
    const paidAmt = Number(sale.paid || 0);
    let payModeText = '';
    if (paidAmt > 0) {
        payModeText = (sale.paymentHistory && sale.paymentHistory.length > 0)
            ? [...new Set(sale.paymentHistory.filter(h => Number(h.amount || 0) > 0).map(h => h.mode || 'Cash'))].join(', ')
            : (sale.paymentMode || 'Cash');
    }
    if (paidAmt > 0 && payModeText) {
        doc.text(`Pay Mode:`, 45, y); doc.text(payModeText, 75, y); y += 5;
    }

    // 🟢 Updated: Txn / Note with word wrap
    if(sale.txnNote) {
        doc.text(`Txn / Note:`, 45, y);
        const noteLines = doc.splitTextToSize(sale.txnNote, 25);
        doc.text(noteLines, 75, y);
        y += (noteLines.length * 4) + 1;
    }
    doc.setFontSize(9);

    // 🟢 Updated: Payment History with word wrap to prevent border overflow
    if(sale.paymentHistory && sale.paymentHistory.length > 0) {
        doc.setFontSize(8); doc.setFont("helvetica", "italic"); doc.setTextColor(80, 80, 80);
        sale.paymentHistory.forEach((hist) => {
            const pDateObj = new Date(hist.date);
            const dd = String(pDateObj.getDate()).padStart(2, '0');
            const mm = String(pDateObj.getMonth() + 1).padStart(2, '0');
            const yyyy = pDateObj.getFullYear();
            const payDate = `${dd}/${mm}/${yyyy}`;
            
            let modeStr = hist.mode ? ` [${hist.mode}]` : '';
            let noteStr = hist.note ? ` - ${hist.note}` : '';
            
            const fullHistoryText = `Paid (${payDate}): Rs. ${hist.amount}${modeStr}${noteStr}`;
            // টেক্সটকে 50mm চওড়ার মধ্যে ভেঙে দেওয়া হলো
            const histLines = doc.splitTextToSize(fullHistoryText, 50);
            
            doc.text(histLines, 45, y);
            y += (histLines.length * 4) + 1; // লাইন অনুযায়ী y এর মান বাড়বে
        });
        doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(0); y += 1;
    }

    if(sale.due > 0) {
        doc.setTextColor(200, 0, 0); doc.text(`Current Due:`, 45, y); doc.text(`Rs. ${sale.due}/-`, 75, y); doc.setTextColor(0); y += 6; 
    }
    y += 6;

    let sigBaseY = pageHeight - 10; 
    if (typeof authorizedSignature !== 'undefined' && authorizedSignature) { doc.addImage(authorizedSignature, 'PNG', 55, sigBaseY - 12, 35, 10); }
    doc.setFontSize(8); doc.setFont("helvetica", "bold"); doc.text(`Authorized Signature`, 72, sigBaseY, {align:"center"});

    const safeItemName = sale.cart && sale.cart.length > 0 ? "Multiple_Items" : sale.item.replace(/\s+/g, '_');
    const fileName = `Money_Receipt_${safeItemName}.pdf`;
    
    window.tempSaleDoc = doc; window.tempSaleFileName = fileName;
    let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
    if(cleanPhone.length === 10) cleanPhone = '91' + cleanPhone; window.tempSalePhone = cleanPhone;
    
    let itemsNamesWA = sale.cart ? sale.cart.map(i => `*${i.name}* (x${i.qty} @ ₹${i.price/i.qty})`).join('\n') : `*${sale.item}* (₹${sale.originalPrice || sale.price})`;
    let dueMsg = sale.due > 0 ? `\n*Due:* ₹${sale.due}\n_Please clear your due amount of ₹${sale.due} as soon as possible._` : '';
    let discMsg = sale.discount > 0 ? `\n*Discount:* ₹${sale.discount}` : '';
    
    let historyText = "";
    if(sale.paymentHistory && sale.paymentHistory.length > 0) {
        historyText = "\n\n*Payment History:*\n";
        sale.paymentHistory.forEach((h) => {
            const hDateObj = new Date(h.date);
            const formattedDate = `${String(hDateObj.getDate()).padStart(2, '0')}/${String(hDateObj.getMonth() + 1).padStart(2, '0')}/${hDateObj.getFullYear()}`;
            let modeStr = h.mode ? ` [${h.mode}]` : '';
            let noteStr = h.note ? ` - ${h.note}` : '';
            historyText += `Paid (${formattedDate}): ₹${h.amount}${modeStr}${noteStr}\n`;
        });
    }
    
    // 🟢 WA Template for PDF Popup Button Support
    let payModeMsgWA = (paidAmt > 0 && payModeText) ? `\n*Payment Mode:* ${payModeText}` : '';
    let noteMsgWA = sale.txnNote ? `\n*Txn/Note:* ${sale.txnNote}` : '';

    window.tempSaleMsg = `Hello ${student.name},\nHere is your Money Receipt for:\n${itemsNamesWA}\n\n*Total Bill:* ₹${origP}${discMsg}\n*Final Payable:* ₹${sale.price}\n*Total Paid:* ₹${sale.paid}${payModeMsgWA}${noteMsgWA}${historyText}${dueMsg}\n\nThank You!`;

    Swal.close();
    setTimeout(() => {
        Swal.fire({
            title: 'Receipt Generated!', icon: 'success',
            html: `
                <div style="display:flex; flex-direction:column; gap:12px; margin-top: 10px;">
                    <button onclick="window.shareSaleReceiptWA()" style="background:#25D366; color:white; border:none; padding:16px; border-radius:12px; font-size:16px; font-weight:bold; cursor:pointer; width:100%; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow: 0 4px 6px rgba(37,211,102,0.2);">
                        <i class="fab fa-whatsapp" style="font-size:20px;"></i> Share to WhatsApp
                    </button>
                    <button onclick="window.sendSaleReceiptSMS()" style="background:#f59e0b; color:white; border:none; padding:16px; border-radius:12px; font-size:16px; font-weight:bold; cursor:pointer; width:100%; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow: 0 4px 6px rgba(245,158,11,0.2);">
                        <i class="fas fa-sms" style="font-size:18px;"></i> Send SMS
                    </button>
                    <button onclick="window.downloadSaleReceiptOnly()" style="background:#64748b; color:white; border:none; padding:16px; border-radius:12px; font-size:16px; font-weight:bold; cursor:pointer; width:100%; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow: 0 4px 6px rgba(100,116,139,0.2);">
                        <i class="fas fa-download" style="font-size:18px;"></i> Download Only
                    </button>
                </div>
            `,
            showCloseButton: true, showConfirmButton: false, allowOutsideClick: false
        });
    }, 100);
};

window.sendSaleWhatsApp = async function(saleId) {
    const sale = salesDataArray.find(s => s.id === saleId);
    if(!sale) return;
    
    let phone = sale.studentId !== 0 && sale.studentId !== 'guest' ? (students.find(st => st.id == sale.studentId)?.phone || '') : (sale.guestPhone || '');
    if(!phone) {
        const { value: guestPhone } = await Swal.fire({ title: 'Enter WhatsApp Number', input: 'tel', showCancelButton: true });
        if(!guestPhone) return; phone = guestPhone;
    }

    let cleanPhone = phone.replace(/[^0-9]/g, '');
    if(cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
    
    const origPrice = sale.originalPrice || sale.price;
    let discountMsg = sale.discount > 0 ? `*Discount Given:* ₹${sale.discount}\n` : '';
    let dueMsg = sale.due > 0 ? `\n*Current Due:* ₹${sale.due}\n_Please clear your due amount of ₹${sale.due} as soon as possible._` : '';
    
    // 🟢 Payment History text for WhatsApp
    let historyText = "";
    if(sale.paymentHistory && sale.paymentHistory.length > 0) {
        historyText = "\n\n*Payment History:*\n";
        sale.paymentHistory.forEach((h) => {
            let modeStr = h.mode ? ` [${h.mode}]` : '';
            let noteStr = h.note ? ` - ${h.note}` : '';
            historyText += `Paid (${new Date(h.date).toLocaleDateString('en-IN')}): ₹${h.amount}${modeStr}${noteStr}\n`;
        });
    }
    
    // Product List Format
    let itemsNamesWA = '';
    if (sale.cart && sale.cart.length > 0) {
        itemsNamesWA = sale.cart.map(i => {
            let rate = i.price / i.qty; 
            return `*${i.name}* (x ${i.qty} @ ₹${rate}) = ₹${i.price}`;
        }).join('\n');
    } else {
        itemsNamesWA = `*${sale.item}* = ₹${sale.originalPrice || sale.price}`;
    }
    
    // 🟢 NEW: Payment Mode & Note (Full Due অর্থাৎ ₹0 Paid হলে দেখাবে না)
    const paidAmt = Number(sale.paid || 0);
    let actualPayMode = '';
    if (paidAmt > 0) {
        actualPayMode = (sale.paymentHistory && sale.paymentHistory.length > 0)
            ? [...new Set(sale.paymentHistory.filter(h => Number(h.amount || 0) > 0).map(h => h.mode || 'Cash'))].join(', ')
            : (sale.paymentMode || 'Cash');
    }
    let payModeMsg = (paidAmt > 0 && actualPayMode) ? `\n*Payment Mode:* ${actualPayMode}` : '';
    let noteMsg = sale.txnNote ? `\n*Txn/Note:* ${sale.txnNote}` : '';

    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const msg = `Hello ${sale.studentName},\n\nThis is your Money Receipt for:\n${itemsNamesWA}\n\n*Total Bill:* ₹${origPrice}\n${discountMsg}*Final Payable:* ₹${sale.price}\n*Total Paid:* ₹${sale.paid}${payModeMsg}${noteMsg}${historyText}${dueMsg}\n\nRegards,\n*${instName}*`;
    
    // 🟢 মাস্টার ফাংশন কল করা হলো
    const studentData = sale.studentId !== 0 && sale.studentId !== 'guest' ? students.find(st => st.id == sale.studentId) : { phone: sale.guestPhone };
    window.choosePhoneAndSend(studentData, 'wa', msg);
};


window.sendSaleSMS = async function(saleId) {
    const sale = salesDataArray.find(s => s.id === saleId);
    if(!sale) return;
    
    let phone = sale.studentId !== 0 && sale.studentId !== 'guest' ? (students.find(st => st.id == sale.studentId)?.phone || '') : (sale.guestPhone || '');
    if (!phone) { Swal.fire('Error', 'Customer phone number is missing!', 'error'); return; }

    let cleanPhone = phone.replace(/[^0-9]/g, '');
    const origPrice = sale.originalPrice || sale.price;
    let discountMsg = sale.discount > 0 ? `Discount: Rs.${sale.discount}\n` : '';
    let dueMsg = sale.due > 0 ? `\nCurrent Due: Rs.${sale.due}\nPlease clear your due amount as soon as possible.` : '';
    
    // 🟢 Payment History text for SMS
    let historyText = "";
    if(sale.paymentHistory && sale.paymentHistory.length > 0) {
        historyText = "\n\nPayment History:\n";
        sale.paymentHistory.forEach((h) => {
            let modeStr = h.mode ? ` [${h.mode}]` : '';
            let noteStr = h.note ? ` - ${h.note}` : '';
            historyText += `Paid (${new Date(h.date).toLocaleDateString('en-IN')}): Rs.${h.amount}${modeStr}${noteStr}\n`;
        });
    }
    
    // Product List Format 
    let itemsNamesSMS = '';
    if (sale.cart && sale.cart.length > 0) {
        itemsNamesSMS = sale.cart.map(i => {
            let rate = i.price / i.qty; 
            return `${i.name} (x ${i.qty} @ Rs.${rate}) = Rs.${i.price}`;
        }).join('\n');
    } else {
        itemsNamesSMS = `${sale.item} = Rs.${sale.originalPrice || sale.price}`;
    }
    
    // 🟢 NEW: Payment Mode & Note (Full Due অর্থাৎ ₹0 Paid হলে দেখাবে না)
    const paidAmt = Number(sale.paid || 0);
    let actualPayMode = '';
    if (paidAmt > 0) {
        actualPayMode = (sale.paymentHistory && sale.paymentHistory.length > 0)
            ? [...new Set(sale.paymentHistory.filter(h => Number(h.amount || 0) > 0).map(h => h.mode || 'Cash'))].join(', ')
            : (sale.paymentMode || 'Cash');
    }
    let payModeMsg = (paidAmt > 0 && actualPayMode) ? `\nPayment Mode: ${actualPayMode}` : '';
    let noteMsg = sale.txnNote ? `\nTxn/Note: ${sale.txnNote}` : '';

    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const msg = `Hello ${sale.studentName},\n\nThis is your Money Receipt for:\n${itemsNamesSMS}\n\nTotal Bill: Rs.${origPrice}\n${discountMsg}Final Payable: Rs.${sale.price}\nTotal Paid: Rs.${sale.paid}${payModeMsg}${noteMsg}${historyText}${dueMsg}\n\nRegards,\n${instName}`;
    
    // 🟢 মাস্টার ফাংশন কল করা হলো
    const studentData = sale.studentId !== 0 && sale.studentId !== 'guest' ? students.find(st => st.id == sale.studentId) : { phone: sale.guestPhone };
    window.choosePhoneAndSend(studentData, 'sms', msg);
};
window.resendSaleReceipt = async function(saleId) {
    const sale = salesDataArray.find(s => s.id === saleId);
    if(!sale) return;
    const student = students.find(st => st.id == sale.studentId);
    if(sale && student) window.generateSalePDF(sale, student);
};



window.sendSaleReceiptSMS = function() {
    const msg = window.tempSaleMsg;
    const phone = window.tempSalePhone;
    
    if (!phone) {
        Swal.fire('Error', 'Student phone number is missing!', 'error');
        return;
    }
    
    window.location.href = `sms:${phone}?body=${encodeURIComponent(msg)}`;
};

window.shareSaleReceiptWA = async function() {
    const doc = window.tempSaleDoc;
    const fileName = window.tempSaleFileName;
    const msg = window.tempSaleMsg;
    const phone = window.tempSalePhone;

    const pdfBlob = doc.output('blob');
    const file = new File([pdfBlob], fileName, { type: 'application/pdf' });

    Swal.close();

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({ files: [file], title: 'Item Receipt', text: msg });
        } catch(e) {
            doc.save(fileName);
            window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
        }
    } else {
        doc.save(fileName);
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    }
};

window.downloadSaleReceiptOnly = function() {
    window.tempSaleDoc.save(window.tempSaleFileName);
    Swal.close();
};

// ==========================================
// 🟢 PENDING ACCESSORY DUES POPUP (THEME ADAPTIVE)
// ==========================================
window.showSalesDuesPopup = function() {
    let selectedYear = document.getElementById('salesYearFilter') ? document.getElementById('salesYearFilter').value : 'Lifetime';
    let selectedMonth = document.getElementById('salesMonthFilter') ? document.getElementById('salesMonthFilter').value : 'All';
    const filterText = document.getElementById('searchSalesHistoryInput') ? document.getElementById('searchSalesHistoryInput').value.toLowerCase().trim() : '';

    let duesList = salesDataArray.filter(s => {
        const sDate = new Date(s.date);
        const sYear = sDate.getFullYear().toString();
        const sMonth = (sDate.getMonth() + 1).toString().padStart(2, '0');
        
        const matchYear = (selectedYear === 'Lifetime' || sYear === selectedYear);
        const matchMonth = (selectedMonth === 'All' || sMonth === selectedMonth);
        const matchSearch = (!filterText || `${s.studentName} ${s.item}`.toLowerCase().includes(filterText));
        
        return matchYear && matchMonth && matchSearch && s.due > 0;
    });

    if (!duesList || duesList.length === 0) return;

    let duesHtml = `<div style="max-height: 60vh; overflow-y: auto; padding-right: 5px;">`;

    duesList.forEach(s => {
        const dateStr = s.date ? new Date(s.date).toLocaleDateString('en-IN') : '';
        const safeId = s.id ? s.id.toString() : '';
        
        let itemName = 'Unknown Item';
        if (s.cart && s.cart.length > 0) {
            itemName = s.cart.map(c => `${c.name} (x${c.qty})`).join(', ');
        } else if (s.item) {
            itemName = s.item;
        }

        let studentImg = 'https://via.placeholder.com/150?text=No+Photo';
        if (typeof students !== 'undefined' && students.length > 0) {
            const matchedStudent = students.find(st => (s.studentId && String(st.id) === String(s.studentId)) || st.name === s.studentName);
            if (matchedStudent && matchedStudent.photo) {
                studentImg = matchedStudent.photo;
            }
        }

        duesHtml += `
            <div style="background: var(--bg-body); border: 2px solid var(--primary); border-radius: 15px; padding: 15px; margin-bottom: 15px; box-shadow: 0 4px 10px rgba(0,0,0,0.08);">
                <div style="display: flex; gap: 15px; align-items: center; margin-bottom: 15px;">
                    <img src="${studentImg}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; border: 2px solid var(--primary);">
                    <div style="text-align: left;">
                        <div style="color: var(--text-main); font-size: 16px; font-weight: 900; line-height: 1.2;">${s.studentName}</div>
                        <div style="color: var(--text-muted); font-size: 12px; margin-top: 4px;"><strong>Date:</strong> ${dateStr}</div>
                    </div>
                </div>
                <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 10px; padding: 10px; text-align: left; margin-bottom: 15px;">
                    <span style="color: var(--text-main); font-weight: bold; font-size: 14px;">Item:</span> 
                    <span style="color: var(--primary); font-size: 14px; font-weight: 700;">${itemName}</span>
                </div>
                <div style="background: var(--bg-card); border: 1.5px dashed var(--danger); border-radius: 12px; padding: 12px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <div style="text-align: left;">
                        <div style="color: var(--danger); font-size: 10px; font-weight: 900; letter-spacing: 0.5px;">TOTAL DUE</div>
                        <div style="color: var(--danger); font-size: 22px; font-weight: 900;">₹${s.due}</div>
                    </div>
                    <button onclick="Swal.close(); setTimeout(() => window.paySaleDue(${safeId}), 300);" style="background: var(--success, #10b981); color: white; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 900; font-size: 14px; cursor: pointer; box-shadow: 0 2px 4px rgba(16,185,129,0.3);">
                        Pay Now <i class="fas fa-chevron-right" style="font-size:11px; margin-left:4px;"></i>
                    </button>
                </div>

                <!-- 🟢 Working Call, WhatsApp & SMS Buttons -->
                <div style="display: flex; gap: 10px; justify-content: space-between;">
                    <button onclick="window.handleAccessoryDueContact('call', '${safeId}')" style="flex: 1; background: #059669; color: white; border: none; padding: 12px; border-radius: 10px; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-phone-alt"></i>
                    </button>
                    <button onclick="window.handleAccessoryDueContact('wa', '${safeId}')" style="flex: 1; background: #25D366; color: white; border: none; padding: 12px; border-radius: 10px; font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <i class="fab fa-whatsapp"></i>
                    </button>
                    <button onclick="window.handleAccessoryDueContact('sms', '${safeId}')" style="flex: 1; background: #0ea5e9; color: white; border: none; padding: 12px; border-radius: 10px; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-sms"></i>
                    </button>
                </div>
            </div>
        `;
    });

    duesHtml += `</div>`;

    Swal.fire({
        title: '<div style="color: var(--danger, #ef4444); font-size: 22px; font-weight: 900; line-height: 1.3;"><i class="fas fa-exclamation-circle"></i> Pending Accessory Dues</div>',
        html: duesHtml,
        showConfirmButton: false,
        showCloseButton: false, 
        footer: '<button onclick="Swal.close()" style="background: var(--danger, #ef4444); color: white; border: none; padding: 12px 30px; border-radius: 8px; font-weight: bold; font-size: 16px; cursor: pointer;">Close</button>',
        background: 'var(--bg-card)',
        color: 'var(--text-main)',
        customClass: { popup: 'rounded-3xl' },
        width: '95%',
        padding: '20px 10px'
    });
};

// 🟢 Helper Function: Call, WhatsApp & SMS পাঠানোর জন্য (কোনো কোটেশন/এরর সমস্যা হবে না)
window.handleAccessoryDueContact = function(type, saleId) {
    const sale = (salesDataArray || []).find(x => String(x.id) === String(saleId));
    if (!sale) return;

    // স্টুডেন্ট লিস্ট থেকে স্টুডেন্টকে খোঁজা
    let matchedStudent = null;
    if (typeof students !== 'undefined' && students.length > 0) {
        matchedStudent = students.find(st => (sale.studentId && String(st.id) === String(sale.studentId)) || st.name === sale.studentName);
    }

    const target = matchedStudent || { name: sale.studentName, phone: sale.guestPhone || sale.phone || '' };

    if (!target.phone && !target.altPhone) {
        Swal.fire('Error', 'Phone number not found for this student!', 'error');
        return;
    }

    // ১. কল করার লজিক
    if (type === 'call') {
        if (matchedStudent && typeof window.callStudent === 'function') {
            window.callStudent(matchedStudent.id);
        } else {
            const cleanPh = (target.phone || target.altPhone).replace(/[^0-9]/g, '');
            window.open(`tel:${cleanPh}`, '_self');
        }
        return;
    }

    // ২. WhatsApp ও SMS-এর মেসেজ তৈরি
    let itemName = 'Accessories';
    if (sale.cart && sale.cart.length > 0) {
        itemName = sale.cart.map(c => `${c.name} (x${c.qty})`).join(', ');
    } else if (sale.item) {
        itemName = sale.item;
    }

    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const myName = typeof MY_NAME !== 'undefined' ? MY_NAME : 'Srikanta Banerjee';
    const msgBody = `Dear ${sale.studentName},\n\nThis is a gentle reminder that your accessory due of ₹${sale.due} for ${itemName} is pending.\n\nPlease clear the due amount at your earliest convenience. Thank you.\n\nRegards,\n${myName}\n(${instName})`;

    // ৩. আপনার মাস্টার ফাংশন (choosePhoneAndSend) থাকলে সেটা দিয়ে পাঠানো, না থাকলে ডাইরেক্ট পাঠানো
    if (typeof window.choosePhoneAndSend === 'function') {
        window.choosePhoneAndSend(target, type, msgBody);
    } else {
        let cleanPhone = (target.phone || target.altPhone).replace(/[^0-9]/g, '');
        if (type === 'wa') {
            if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
            window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msgBody)}`, '_blank');
        } else if (type === 'sms') {
            window.open(`sms:${cleanPhone}?body=${encodeURIComponent(msgBody)}`, '_self');
        }
    }
};
window.processSale = processSale;
// 🟢 NEW: Smart Autocomplete for Cart Item Input
document.addEventListener('DOMContentLoaded', () => {
    const itemNameInput = document.getElementById('itemName');
    if (itemNameInput && !document.getElementById('itemSuggestions')) {
        itemNameInput.removeAttribute('list'); // আগের ডাটালিস্ট রিমুভ করা হলো
        
        const wrapper = document.createElement('div');
        wrapper.style.position = 'relative';
        wrapper.style.width = '100%';
        
        itemNameInput.parentNode.insertBefore(wrapper, itemNameInput);
        wrapper.appendChild(itemNameInput);
        
        const suggDiv = document.createElement('div');
        suggDiv.id = 'itemSuggestions';
        suggDiv.style.cssText = 'display:none; position:absolute; top:100%; left:0; width:100%; max-height:180px; overflow-y:auto; background:var(--bg-card); border:1px solid var(--border-color); border-radius:8px; z-index:1000; box-shadow:0 4px 10px rgba(0,0,0,0.15); margin-top:5px; text-align:left;';
        wrapper.appendChild(suggDiv);
        
        itemNameInput.addEventListener('input', function() {
            window.showItemSuggestions();
            window.autoFillItemPrice();
        });
        itemNameInput.addEventListener('focus', window.showItemSuggestions);
        
        document.addEventListener('click', (e) => {
            if(e.target !== itemNameInput) suggDiv.style.display = 'none';
        });
    }
});

window.showItemSuggestions = function() {
    const input = document.getElementById('itemName');
    const suggDiv = document.getElementById('itemSuggestions');
    if(!input || !suggDiv) return;
    
    const val = input.value.toLowerCase().trim();
    suggDiv.innerHTML = '';
    
    let matches = window.stockInventory;
    if (val) {
        matches = window.stockInventory.filter(i => i.name.toLowerCase().includes(val));
    }
    
    if (matches.length === 0) {
        suggDiv.style.display = 'none';
        return;
    }
    
    matches.forEach(item => {
        const div = document.createElement('div');
        const stockClr = item.qty <= 0 ? 'var(--danger)' : 'var(--text-muted)';
        div.style.cssText = 'padding: 12px; border-bottom: 1px solid var(--border-color); cursor: pointer; display: flex; justify-content: space-between; align-items: center; transition: 0.2s;';
        div.innerHTML = `
            <span style="font-size: 13px; font-weight: 600; color: var(--text-main);">${item.name}</span> 
            <span style="color: ${stockClr}; font-size: 11px; font-weight: bold; background: var(--bg-body); padding: 2px 6px; border-radius: 4px;">Stock: ${item.qty}</span>
        `;
        div.onclick = function() {
            input.value = item.name;
            suggDiv.style.display = 'none';
            window.autoFillItemPrice(); // ক্লিক করার সাথে সাথে দাম বসে যাবে
        };
        suggDiv.appendChild(div);
    });
    suggDiv.style.display = 'block';
};

window.autoFillItemPrice = function() {
    const inputName = document.getElementById('itemName').value.trim();
    const item = window.stockInventory.find(i => i.name.toLowerCase() === inputName.toLowerCase());
    
    if (item) {
        window.currentUnitPrice = item.price; 
        window.updateSalePriceCalc(); 
    } else {
        window.currentUnitPrice = 0;
        document.getElementById('itemPrice').value = '';
    }
};
window.exportAllStudentsPDF = async function() {
    if (!students || students.length === 0) {
        Swal.fire('Info', 'No students available to export.', 'info');
        return;
    }

    Swal.fire({ title: 'Generating PDF...', text: 'Please wait...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        let y = 20;

        // 🟢 PDF Header
        if (typeof instituteLogo !== 'undefined' && instituteLogo) {
            doc.addImage(instituteLogo, 'JPEG', 15, 10, 15, 15);
        }
        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0);
        doc.text(typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes', pageWidth/2, 18, {align: "center"});
        
        doc.setFontSize(12);
        doc.setTextColor(80);
        doc.text("Complete Student Directory", pageWidth/2, 25, {align: "center"});
        
        doc.setDrawColor(200);
        doc.setLineWidth(0.5);
        doc.line(15, 30, pageWidth-15, 30);
        y = 40;

        // 🟢 Student Row Drawing Function (Updated with Address)
        const drawStudentRow = (s, isActive) => {
            if (y > pageHeight - 35) { // পেজ শেষ হলে নতুন পেজ নেবে
                doc.addPage();
                y = 20;
            }
            
            // Student Photo
            if (s.photo) {
                try {
                    doc.addImage(s.photo, 'JPEG', 15, y, 18, 18);
                    doc.setDrawColor(0);
                    doc.setLineWidth(0.3);
                    doc.rect(15, y, 18, 18);
                } catch(e) {
                    doc.setDrawColor(200); doc.setFillColor(240); doc.rect(15, y, 18, 18, 'FD');
                }
            } else {
                doc.setDrawColor(200); doc.setFillColor(240); doc.rect(15, y, 18, 18, 'FD');
                doc.setFontSize(8); doc.setTextColor(150); doc.text("No Pic", 24, y + 10, {align:'center'});
            }

            // Student Details
            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(0);
            doc.text(`${s.name} (ID: ${s.serial_no})`, 38, y + 4);
            
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(80);
            doc.text(`Class: ${s.class || 'N/A'}  |  Phone: ${s.phone || 'N/A'}`, 38, y + 9);
            
            let joinDate = s.joining_date ? new Date(s.joining_date).toLocaleDateString('en-IN') : 'N/A';
            doc.text(`Joined: ${joinDate}  |  Fee: Rs. ${s.fee_amount || 0}`, 38, y + 14);

            // 🟢 NEW: Address Added Here
            let addressText = s.address ? s.address : 'N/A';
            // ঠিকানা খুব বড় হলে কেটে ছোট করে দেবে যাতে ডিজাইন নষ্ট না হয়
            if (addressText.length > 60) addressText = addressText.substring(0, 60) + '...'; 
            doc.text(`Address: ${addressText}`, 38, y + 19);

            // Active/Inactive Badge
            doc.setFontSize(9);
            doc.setFont("helvetica", "bold");
            if (isActive) {
                doc.setTextColor(16, 185, 129); // Green
                doc.text("ACTIVE", pageWidth - 15, y + 9, {align: "right"});
            } else {
                doc.setTextColor(239, 68, 68); // Red
                doc.text("INACTIVE", pageWidth - 15, y + 9, {align: "right"});
            }
            
            // Bottom line for row
            doc.setDrawColor(230);
            doc.setLineWidth(0.2);
            doc.line(15, y + 24, pageWidth-15, y + 24);
            
            y += 29; // পরের স্টুডেন্টের জন্য গ্যাপ বাড়ানো হলো
        };

        // 🟢 Separate Active and Inactive Students
        const activeStudents = students.filter(s => window.isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));
        const inactiveStudents = students.filter(s => !window.isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));

        // 🟢 Draw Active Students
        if (activeStudents.length > 0) {
            doc.setFontSize(13);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(16, 185, 129);
            doc.text(`Active Students (${activeStudents.length})`, 15, y);
            y += 8;
            activeStudents.forEach(s => drawStudentRow(s, true));
        }

        // 🟢 Draw Inactive Students
        if (inactiveStudents.length > 0) {
            y += 5;
            if (y > pageHeight - 30) { doc.addPage(); y = 20; }
            doc.setFontSize(13);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(239, 68, 68);
            doc.text(`Inactive Students (${inactiveStudents.length})`, 15, y);
            y += 8;
            inactiveStudents.forEach(s => drawStudentRow(s, false));
        }

        // 🟢 Page Footer
        const pageCount = doc.getNumberOfPages();
        for(let i=1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(150);
            doc.setFont("helvetica", "normal");
            doc.text(`Page ${i} of ${pageCount}  |  Generated on: ${new Date().toLocaleDateString('en-IN')}`, pageWidth/2, pageHeight - 10, {align: 'center'});
        }

        doc.save(`Student_Directory_${new Date().toISOString().split('T')[0]}.pdf`);
        Swal.close();

    } catch (error) {
        console.error(error);
        Swal.fire('Error', 'Failed to generate PDF. Check console for details.', 'error');
    }
};
window.openThemeSelector = function() {
    let isAutoTheme = localStorage.getItem('auto_theme_enabled') !== 'false';

    Swal.fire({
        title: 'Choose Theme',
        html: `
            <div style="background: var(--bg-input); padding: 15px; border-radius: 12px; margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center; border: 1px solid var(--border-color);">
                <span style="font-weight: bold; font-size: 15px; color: var(--text-main);"><i class="fas fa-magic" style="color: var(--primary); margin-right: 5px;"></i> Auto Daily Theme</span>
                
                <label style="position: relative; display: inline-block; width: 50px; height: 28px;">
                    <input type="checkbox" id="autoThemeToggle" ${isAutoTheme ? 'checked' : ''} onchange="toggleAutoTheme(this.checked)" style="opacity: 0; width: 0; height: 0;">
                    <span style="position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: ${isAutoTheme ? 'var(--success)' : 'var(--secondary)'}; border-radius: 34px; transition: .4s;">
                        <span style="position: absolute; content: ''; height: 20px; width: 20px; left: ${isAutoTheme ? '26px' : '4px'}; bottom: 4px; background-color: white; border-radius: 50%; transition: .4s; box-shadow: 0 2px 5px rgba(0,0,0,0.2);"></span>
                    </span>
                </label>
            </div>

            <div id="manualThemeGrid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; transition: 0.3s; opacity: ${isAutoTheme ? '0.4' : '1'}; pointer-events: ${isAutoTheme ? 'none' : 'auto'};">
                <button onclick="changePortalTheme('light')" style="background: #f8fafc; color: #1e293b; border: 2px solid #cbd5e1; padding: 12px; border-radius: 12px; font-weight: bold; font-size: 14px; cursor: pointer;">☀️ Light</button>
                <button onclick="changePortalTheme('dark')" style="background: #1e293b; color: #f1f5f9; border: 2px solid #334155; padding: 12px; border-radius: 12px; font-weight: bold; font-size: 14px; cursor: pointer;">🌙 Dark</button>
                
                <button onclick="changePortalTheme('blue')" style="background: #e0f2fe; color: #0369a1; border: 2px solid #bae6fd; padding: 12px; border-radius: 12px; font-weight: bold; font-size: 14px; cursor: pointer;">🌊 Ocean Blue</button>
                <button onclick="changePortalTheme('green')" style="background: #dcfce7; color: #166534; border: 2px solid #bbf7d0; padding: 12px; border-radius: 12px; font-weight: bold; font-size: 14px; cursor: pointer;">🍃 Nature Green</button>
                
                <button onclick="changePortalTheme('magenta')" style="background: #fae8ff; color: #86198f; border: 2px solid #f5d0fe; padding: 12px; border-radius: 12px; font-weight: bold; font-size: 14px; cursor: pointer;">🎨 Magenta</button>
                
                <button onclick="changePortalTheme('orange-red')" style="background: #ffe8e0; color: #a62d00; border: 2px solid #ffc3b3; padding: 12px; border-radius: 12px; font-weight: bold; font-size: 14px; cursor: pointer;">🔥 Orange Red</button>
                
                <button onclick="changePortalTheme('purple-dark')" style="background: #3b0764; color: #f3e8ff; border: 2px solid #5b21b6; padding: 12px; border-radius: 12px; font-weight: bold; font-size: 14px; cursor: pointer; grid-column: span 2;">🌌 Purple Night</button>
            </div>
        `,
        showConfirmButton: false,
        showCloseButton: true,
        background: 'var(--bg-card)',
        color: 'var(--text-main)'
    });
};

// 🟢 অটো থিম অন/অফ করার লজিক
window.toggleAutoTheme = function(isChecked) {
    localStorage.setItem('auto_theme_enabled', isChecked);
    
    // সাথে সাথে সুইচ এবং ম্যানুয়াল বাটনগুলোর ডিজাইন আপডেট করা
    const grid = document.getElementById('manualThemeGrid');
    if(grid) {
        grid.style.opacity = isChecked ? '0.4' : '1';
        grid.style.pointerEvents = isChecked ? 'none' : 'auto';
    }
    const toggleBg = document.querySelector('input#autoThemeToggle + span');
    const toggleCircle = document.querySelector('input#autoThemeToggle + span > span');
    if(toggleBg && toggleCircle) {
        toggleBg.style.backgroundColor = isChecked ? 'var(--success)' : 'var(--secondary)';
        toggleCircle.style.left = isChecked ? '26px' : '4px';
    }
    
    // নতুন সেটিং অনুযায়ী সাথে সাথে থিম লোড করা
    loadTheme();
};

// 🔴 ম্যানুয়ালি থিম সিলেক্ট করার লজিক
window.changePortalTheme = function(themeName) {
    localStorage.setItem('auto_theme_enabled', 'false'); // ম্যানুয়াল সিলেক্ট করলে অটো অফ হয়ে যাবে
    localStorage.setItem('app_theme', themeName);
    document.body.setAttribute('data-theme', themeName);
    
    Swal.close();
    loadTheme(); // বাটন টেক্সট আপডেট করার জন্য
};
// ==========================================
// 🟢 LEADERBOARD, CERTIFICATE & REWARDS LOGIC
// ==========================================
// 🟢 সাপ্তাহিক র‍্যাংক ক্যালকুলেশন (রবিবার থেকে শনিবার)
window.calculateWeeklyRank = function(studentId) {
    const now = new Date();
    const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    
    // বর্তমান সপ্তাহের রবিবারের তারিখ বের করা
    const sunday = new Date(now);
    sunday.setDate(now.getDate() - currentDay);
    sunday.setHours(0, 0, 0, 0);

    // বর্তমান সপ্তাহের শনিবারের তারিখ বের করা
    const saturday = new Date(sunday);
    saturday.setDate(sunday.getDate() + 6);
    saturday.setHours(23, 59, 59, 999);

    let studentStats = [];
    students.forEach(student => {
        if (student.practice_log && student.practice_log.length > 0) {
            let weeklyMins = 0;
            student.practice_log.forEach(log => {
                const parts = log.date.split('/');
                let logDate = parts.length === 3 ? new Date(parts[2], parts[1] - 1, parts[0]) : new Date(log.date);
                logDate.setHours(0,0,0,0);
                
                // শুধুমাত্র এই সপ্তাহের রবিবার থেকে শনিবারের ডেটা নেবে
                if (logDate >= sunday && logDate <= saturday) {
                    weeklyMins += (parseInt(log.minutes) || 0);
                }
            });
            if (weeklyMins > 0) studentStats.push({ id: student.id, mins: weeklyMins });
        }
    });

    studentStats.sort((a, b) => b.mins - a.mins);
    const rankIndex = studentStats.findIndex(st => st.id === studentId);
    return (rankIndex !== -1 && rankIndex < 3) ? rankIndex + 1 : null;
};

// 🟢 Practice Leaderboard Logic (Compact Layout + Publish Fix)
window.renderPracticeLeaderboard = function() {
    const filter = document.getElementById('leaderboardFilter');
    if(!filter) return;
    const filterVal = filter.value;
    const listContainer = document.getElementById('practiceLeaderboardList');
    if(!listContainer) return;

    const now = new Date();
    now.setHours(0,0,0,0);

    let startDate, endDate;
    let shortRankType = ""; // 🟢 পাবলিশ করার জন্য পিরিয়ডের নাম

    if (filterVal === 'last_week') {
        startDate = new Date(now);
        startDate.setDate(now.getDate() - now.getDay() - 7);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
        shortRankType = "LAST WEEK";
    } else if (filterVal === 'last_month') {
        startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
        shortRankType = "LAST MONTH";
    } else if (filterVal === 'weekly') {
        const dayOfWeek = now.getDay();
        const diff = now.getDate() - dayOfWeek;
        startDate = new Date(now);
        startDate.setDate(diff);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(now);
        endDate.setHours(23, 59, 59, 999);
        shortRankType = "THIS WEEK";
    } else if (filterVal === 'monthly') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        endDate = new Date(now);
        endDate.setHours(23, 59, 59, 999);
        shortRankType = "THIS MONTH";
    } else if (filterVal === 'yearly') {
        startDate = new Date(now.getFullYear(), 0, 1);
        endDate = new Date(now);
        endDate.setHours(23, 59, 59, 999);
        shortRankType = "THIS YEAR";
    } else {
        startDate = new Date(2000, 0, 1); 
        endDate = new Date(now);
        endDate.setHours(23, 59, 59, 999);
        shortRankType = "LIFETIME";
    }

    let studentStats = {};
    students.forEach(student => {
        if (student.practice_log && student.practice_log.length > 0) {
            let totalMins = 0;
            student.practice_log.forEach(log => {
                const parts = log.date.split('/');
                let logDate = parts.length === 3 ? new Date(parts[2], parts[1] - 1, parts[0]) : new Date(log.date);
                logDate.setHours(0,0,0,0);
                if (logDate >= startDate && logDate <= endDate) totalMins += (parseInt(log.minutes) || 0);
            });
            if (totalMins > 0) studentStats[student.id] = { student: student, totalMins: totalMins };
        }
    });

    let leaderboard = Object.values(studentStats);
    leaderboard.sort((a, b) => b.totalMins - a.totalMins);
    leaderboard = leaderboard.slice(0, 10); 

    listContainer.innerHTML = '';
    if (leaderboard.length === 0) {
        listContainer.innerHTML = '<p style="text-align:center; color:gray; font-size:12px; padding: 15px;">No practice logged for this period.</p>';
        window.currentTop3ForPublish = []; // 🟢 রিসেট করা হলো যদি ডেটা না থাকে
        return;
    }

// 🟢 ম্যাজিক ফিক্স: পাবলিশ করার জন্য ডেটা গ্লোবাল ভেরিয়েবলে সেভ করা হচ্ছে (Time সহ)
    window.currentTop3ForPublish = leaderboard.slice(0, 3).map((item, index) => ({
        id: item.student.id,
        name: item.student.name,
        photo: item.student.photo,
        rank: index + 1,
        totalMins: item.totalMins // 🟢 NEW: Practice time added here
    }));
    window.currentPublishPeriod = shortRankType;

    leaderboard.forEach((item, index) => {
        const s = item.student;
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        
        let h = Math.floor(item.totalMins / 60); let m = item.totalMins % 60;
        let timeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;

        let isTop3 = index < 3;
        
        let themeColor = isTop3 ? '#f59e0b' : '#4f46e5';
        let shadowColor = isTop3 ? 'rgba(245, 158, 11, 0.3)' : 'rgba(79, 70, 229, 0.3)';

        let rankHtml = '';
        if (index === 0) {
            rankHtml = `<svg width="20" height="26" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 0 L12 12 L20 0 H24 L12 16 L0 0 H4 Z" fill="#3b82f6"/><circle cx="12" cy="18" r="8" fill="#facc15"/><text x="12" y="21.5" fill="white" font-size="10" font-weight="bold" font-family="sans-serif" text-anchor="middle">1</text></svg>`;
        } else if (index === 1) {
            rankHtml = `<svg width="20" height="26" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 0 L12 12 L20 0 H24 L12 16 L0 0 H4 Z" fill="#3b82f6"/><circle cx="12" cy="18" r="8" fill="#cbd5e1"/><text x="12" y="21.5" fill="white" font-size="10" font-weight="bold" font-family="sans-serif" text-anchor="middle">2</text></svg>`;
        } else if (index === 2) {
            rankHtml = `<svg width="20" height="26" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 0 L12 12 L20 0 H24 L12 16 L0 0 H4 Z" fill="#3b82f6"/><circle cx="12" cy="18" r="8" fill="#d97706"/><text x="12" y="21.5" fill="white" font-size="10" font-weight="bold" font-family="sans-serif" text-anchor="middle">3</text></svg>`;
        } else {
            rankHtml = `<span style="font-size: 14px; font-weight: 800; color: #64748b;">#${index+1}</span>`;
        }

        let buttonsHtml = '';
        if (isTop3) {
            buttonsHtml = `
            <div style="display:flex; gap:4px; align-items:center; margin-top:4px; flex-wrap:wrap;">
                <button onclick="window.generatePracticeCertificate(${s.id}, ${index+1}, '${filterVal}', ${item.totalMins})" style="background:#f59e0b; color:white; border:none; padding:3px 6px; border-radius:4px; font-size:9px; font-weight:bold; display:flex; align-items:center; gap:3px; cursor:pointer;"><i class="fas fa-award"></i> Cert</button>
                <button onclick="window.sendLeaderboardMsg('wa', ${s.id}, ${index+1}, '${filterVal}')" style="background:#25D366; color:white; border:none; padding:3px 6px; border-radius:4px; font-size:10px; cursor:pointer; display:flex; align-items:center; justify-content:center;"><i class="fab fa-whatsapp"></i></button>
                <button onclick="window.sendLeaderboardMsg('sms', ${s.id}, ${index+1}, '${filterVal}')" style="background:#3b82f6; color:white; border:none; padding:3px 6px; border-radius:4px; font-size:10px; cursor:pointer; display:flex; align-items:center; justify-content:center;"><i class="fas fa-sms"></i></button>
            </div>
            `;
        }

        listContainer.innerHTML += `
        <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-card); padding:10px; border-radius:10px; margin-bottom:10px; border:1px solid var(--border-color); box-shadow:0 2px 4px rgba(0,0,0,0.04); width:100%; box-sizing:border-box;">
            <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
                <div style="width:22px; flex-shrink:0; display:flex; justify-content:center; align-items:center;">
                    ${rankHtml}
                </div>
                <div style="flex-shrink:0;">
                    <img src="${photoSrc}" style="width:36px; height:36px; border-radius:50%; object-fit:cover; border:2px solid ${themeColor}; background:white;" onclick="closeModal('leaderboardModal'); showStudentDetails(${s.id})">
                </div>
                <div style="flex:1; min-width:0; display:flex; flex-direction:column; justify-content:center;">
                    <div style="font-weight:700; font-size:13px; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; cursor:pointer;" onclick="closeModal('leaderboardModal'); showStudentDetails(${s.id})">${s.name}</div>
                    <div style="font-size:10px; color:var(--text-muted); margin-bottom:${isTop3 ? '2px' : '0'};">${s.class || 'Guitar'}</div>
                    ${buttonsHtml}
                </div>
            </div>
            <div style="flex-shrink:0; margin-left:6px;">
                <div style="background:${themeColor}; color:white; padding:4px 8px; border-radius:15px; font-size:11px; font-weight:700; display:flex; align-items:center; gap:4px; box-shadow:0 2px 4px ${shadowColor}; letter-spacing:0.5px;">
                    <i class="fas fa-clock" style="font-size:10px;"></i> ${timeStr}
                </div>
            </div>
        </div>
        `;
    });

    // 🟢 Publish & Hide Buttons
    listContainer.innerHTML += `
        <div style="display: flex; gap: 10px; margin-top: 15px; border-top: 2px dashed var(--border-color); padding-top: 15px;">
            <button onclick="publishLeaderboardToPortal()" style="flex: 1; padding: 12px; border-radius: 8px; border: none; background: linear-gradient(135deg, #8b5cf6, #6366f1); color: white; font-weight: bold; cursor: pointer; box-shadow: 0 4px 10px rgba(99, 102, 241, 0.3);">
                <i class="fas fa-bullhorn"></i> Publish Top 3 to Portal
            </button>
            <button onclick="clearPublishedLeaderboard()" style="padding: 12px; border-radius: 8px; border: none; background: var(--bg-input); color: var(--danger); font-weight: bold; cursor: pointer; border: 1px solid var(--danger);">
                <i class="fas fa-eye-slash"></i> Hide
            </button>
        </div>
    `;
};

// 🟢 Firebase-এ সেভ করার ফাংশন (MAGIC FIX 2: Direct Firebase Cloud Push & Instant UI)
window.publishLeaderboardToPortal = function() {
    if(!window.currentTop3ForPublish || window.currentTop3ForPublish.length === 0) {
        Swal.fire({title: 'Info', text: 'No students to publish!', icon: 'info', didOpen: (el) => { el.parentElement.style.zIndex = '999999'; }}); 
        return;
    }

    const dataToSave = {
        period: window.currentPublishPeriod,
        topStudents: window.currentTop3ForPublish
    };
    
    // 🟢 সরাসরি ফায়ারবেস ক্লাউডে ডেটা পুশ করা হচ্ছে (১০০% গ্যারান্টি)
    const user = firebase.auth().currentUser;
    if(user) {
        db.collection('music_classes').doc(user.uid).set({
            published_leaderboard: dataToSave
        }, { merge: true }).catch(e => console.error("Cloud push failed:", e));
    }

    // 🟢 ক্লিক করার সাথে সাথেই সাকসেস নোটিফিকেশন দেখাবে (সবার ওপরে)
    Swal.fire({
        toast: true, 
        position: 'top-end', 
        icon: 'success', 
        title: 'Published to Portals!', 
        showConfirmButton: false, 
        timer: 2500,
        didOpen: (toast) => {
            toast.parentElement.style.zIndex = '999999'; 
        }
    });
};

// 🟢 পাবলিশ হাইড বা ক্লিয়ার করার ফাংশন (Direct Firebase Delete)
window.clearPublishedLeaderboard = function() {
    
    // 🟢 ফায়ারবেস ক্লাউড থেকে সরাসরি মুছে ফেলা হচ্ছে
    const user = firebase.auth().currentUser;
    if(user) {
        db.collection('music_classes').doc(user.uid).update({
            published_leaderboard: firebase.firestore.FieldValue.delete()
        }).catch(e => console.log(e));
    }
    
    // 🟢 ক্লিক করার সাথে সাথেই নোটিফিকেশন দেখাবে (সবার ওপরে)
    Swal.fire({
        toast: true, 
        position: 'top-end', 
        icon: 'success', 
        title: 'Hidden from Portals', 
        showConfirmButton: false, 
        timer: 2500,
        didOpen: (toast) => {
            toast.parentElement.style.zIndex = '999999'; 
        }
    });
};

// 🟢 1. Send SMS / WA Message for Leaderboard (নির্দিষ্ট মাস ও সাল উল্লেখ সহ)
window.sendLeaderboardMsg = function(type, studentId, rank, timeRange) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;
    
    const now = new Date();
    let periodText = "";
    
// 🟢 সময় অনুযায়ী ডাইনামিক টেক্সট তৈরি
    if (timeRange === 'last_week') {
        const sunday = new Date(now);
        sunday.setDate(now.getDate() - now.getDay() - 7);
        periodText = `the week of ${sunday.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'})}`;
    } else if (timeRange === 'last_month') {
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        periodText = `${lastMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`;
    } else if (timeRange === 'weekly') {
        const sunday = new Date(now);
        sunday.setDate(now.getDate() - now.getDay());
        periodText = `the week of ${sunday.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'})}`;
    } else if (timeRange === 'monthly') {
        periodText = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    } else if (timeRange === 'yearly') {
        periodText = "the year " + now.getFullYear(); 
    } else {
        periodText = "Lifetime";
    }

    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    
    // msg এর বদলে msgBody লিখুন
    let msgBody = `🎉 Congratulations ${student.name}!\n\nYou have secured Rank #${rank} in the Practice Leaderboard for *${periodText}*! Keep up the great work and keep practicing. 🎸🎹\n\nRegards,\n${instName}`;

    // 🟢 মাস্টার ফাংশন কল করা হলো
    window.choosePhoneAndSend(student, type, msgBody);
};

// =========================================================================
// 🟢 GENERATE PRACTICE CERTIFICATE PDF (Text Wrapping & Beautiful Layout Fix)
// =========================================================================
window.generatePracticeCertificate = async function(studentId, rank, timeRange, totalMins) {
    const student = students.find(s => s.id === studentId);
    if (!student) {
        Swal.fire('Error', 'Student not found!', 'error');
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Swal.fire('Error', 'PDF Library is still loading. Please try again in a few seconds.', 'warning');
        return;
    }

    Swal.fire({ 
        title: 'Generating Certificate...', 
        text: 'Please wait...', 
        allowOutsideClick: false, 
        didOpen: () => { Swal.showLoading(); } 
    });

    setTimeout(async () => {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
            const width = doc.internal.pageSize.getWidth();
            const height = doc.internal.pageSize.getHeight();
            const now = new Date();
            
            // 🟢 পিরিয়ড বা মাসের নাম বের করা
            let periodText = "";
            if (timeRange === 'last_week') {
                const lastSunday = new Date(now);
                lastSunday.setDate(now.getDate() - now.getDay() - 7);
                const lastSaturday = new Date(lastSunday);
                lastSaturday.setDate(lastSunday.getDate() + 6);
                periodText = `the week of ${lastSunday.toLocaleDateString('en-IN', {day:'2-digit', month:'short'})} to ${lastSaturday.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'})}`;
            } else if (timeRange === 'last_month') {
                const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                periodText = lm.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
            } else if (timeRange === 'weekly') {
                periodText = "This Week";
            } else if (timeRange === 'monthly') {
                periodText = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
            } else if (timeRange === 'yearly') {
                periodText = "Year " + now.getFullYear(); 
            } else {
                periodText = "Lifetime Achievement";
            }

            // 🟢 ১. সুন্দর ডাবল বর্ডার (Beautiful Golden & Slate Borders)
            const margin = 15;
            doc.setFillColor(255, 255, 255);
            doc.rect(0, 0, width, height, 'F');

            doc.setDrawColor(218, 165, 32); // Golden Rod
            doc.setLineWidth(3);
            doc.rect(margin, margin, width - (margin * 2), height - (margin * 2)); 
            
            doc.setDrawColor(30, 41, 59); // Dark Slate
            doc.setLineWidth(0.5);
            doc.rect(margin + 4, margin + 4, width - (margin * 2) - 8, height - (margin * 2) - 8);

            let y = margin + 18;
            
            // 🟢 ২. ইনস্টিটিউটের নাম (TEXT WRAPPING FIX)
            const instName = (typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'GUITAR, BASS GUITAR, PIANO, KEYBOARD, VIOLIN, MANDOLIN CLASSES').toUpperCase();
            doc.setFontSize(18);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(184, 134, 11); // Dark Golden Rod
            
            const maxTextWidth = width - (margin * 2) - 20; 
            const titleLines = doc.splitTextToSize(instName, maxTextWidth);
            doc.text(titleLines, width / 2, y, { align: 'center' });
            
            // লাইন কটি হলো তার ওপর ভিত্তি করে Y পজিশন বাড়ানো হলো
            y += (titleLines.length * 8) + 6;
            
            // 🟢 ৩. লোগো এবং জলছাপ (Logo & Watermark)
            if (typeof instituteLogo !== 'undefined' && instituteLogo) {
                const logoSize = 25;
                doc.addImage(instituteLogo, 'JPEG', (width / 2) - (logoSize / 2), y, logoSize, logoSize);
                
                doc.saveGraphicsState();
                doc.setGState(new doc.GState({ opacity: 0.05 })); 
                doc.addImage(instituteLogo, 'JPEG', (width / 2) - 60, (height / 2) - 50, 120, 120);
                doc.restoreGraphicsState();
                
                y += logoSize + 12;
            } else {
                y += 10;
            }

            // 🟢 ৪. সার্টিফিকেটের হেডিং
            doc.setFontSize(30); 
            doc.setTextColor(15, 23, 42);
            doc.text("CERTIFICATE OF ACHIEVEMENT", width / 2, y, { align: "center" });
            y += 12; 
            
            doc.setFontSize(14); 
            doc.setFont("helvetica", "italic"); 
            doc.setTextColor(100, 116, 139);
            doc.text("This certificate is proudly presented to", width / 2, y, { align: "center" });
            y += 15; 
            
            // 🟢 ৫. স্টুডেন্টের ছবি
            if(student.photo) {
                const photoSize = 35;
                doc.addImage(student.photo, 'JPEG', (width / 2) - (photoSize / 2), y, photoSize, photoSize);
                doc.setDrawColor(218, 165, 32); 
                doc.setLineWidth(1); 
                doc.rect((width / 2) - (photoSize / 2), y, photoSize, photoSize); 
                y += photoSize + 15; 
            } else {
                y += 10;
            }

            // 🟢 ৬. স্টুডেন্টের নাম
            doc.setFontSize(32); 
            doc.setTextColor(0, 0, 0); 
            doc.setFont("helvetica", "bold");
            doc.text(student.name, width / 2, y, { align: "center" });
            y += 14; 
            
            // 🟢 ৭. Practice Details
            doc.setFontSize(15); 
            doc.setTextColor(51, 65, 85); 
            doc.setFont("helvetica", "normal");
            let h = Math.floor(totalMins / 60); let m = totalMins % 60;
            let timeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;
            
            doc.text(`For securing Rank #${rank} during ${periodText}`, width / 2, y, { align: "center" });
            y += 10;
            doc.setFont("helvetica", "bold");
            doc.setTextColor(218, 165, 32); // Golden accent for time
            doc.text(`with a total practice time of ${timeStr}.`, width / 2, y, { align: "center" });

            // 🟢 ৮. Footer (Date & Signature)
            const footerY = height - margin - 20; 
            doc.setFontSize(12); 
            doc.setTextColor(0, 0, 0); 
            doc.setFont("helvetica", "bold");
            doc.text(`Date: ${now.toLocaleDateString('en-IN')}`, margin + 25, footerY + 5);
            
            if (typeof authorizedSignature !== 'undefined' && authorizedSignature) {
                doc.addImage(authorizedSignature, 'PNG', width - margin - 75, footerY - 18, 45, 18);
            }
            doc.setDrawColor(0); 
            doc.setLineWidth(0.5); 
            doc.line(width - margin - 80, footerY + 2, width - margin - 20, footerY + 2);
            doc.setFontSize(11);
            doc.setFont("helvetica", "normal");
            doc.text("Authorized Signature", width - margin - 50, footerY + 8, { align: "center" });

            // 🟢 ৯. Save & Prepare for WhatsApp
            const fileName = `Certificate_${student.name.replace(/\s+/g, '_')}.pdf`;
            window.tempCertDoc = doc; 
            window.tempCertFileName = fileName;
            
            let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
            if(cleanPhone.length === 10) cleanPhone = '91' + cleanPhone; 
            window.tempCertPhone = cleanPhone;
            
            const instNameTxt = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
            window.tempCertMsg = `🎉 Congratulations ${student.name}!\n\nHere is your Practice Certificate for *${periodText}*.\nRank: #${rank}\nTotal Time: ${timeStr}\n\nKeep practicing! 🎸🎹\n\nRegards,\nSrikanta Banerjee\n(${instNameTxt})`;

            Swal.close();
            setTimeout(() => {
                Swal.fire({
                    title: 'Certificate Ready!', 
                    icon: 'success',
                    html: `
                    <div style="display:flex; flex-direction:column; gap:10px; margin-top:15px;">
                        <button onclick="window.shareCertWA()" style="background:#25D366; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:14px;"><i class="fab fa-whatsapp"></i> Share to WhatsApp</button>
                        <button onclick="window.downloadCertOnly()" style="background:#3b82f6; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:14px;"><i class="fas fa-download"></i> Download PDF</button>
                    </div>`,
                    showCloseButton: true, 
                    showConfirmButton: false, 
                    allowOutsideClick: false
                });
            }, 100);

        } catch (error) {
            console.error("Certificate Generation Error: ", error);
            Swal.fire('Error', 'Failed to generate Certificate. Check console for details.', 'error');
        }
    }, 500);
};

window.shareCertWA = async function() {
    const doc = window.tempCertDoc; const fileName = window.tempCertFileName;
    const msg = window.tempCertMsg; const phone = window.tempCertPhone;
    const pdfBlob = doc.output('blob'); const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
    Swal.close();
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Certificate', text: msg }); } 
        catch(e) { doc.save(fileName); if(phone) window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank'); }
    } else {
        doc.save(fileName); if(phone) window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    }
};

window.downloadCertOnly = function() {
    window.tempCertDoc.save(window.tempCertFileName);
    Swal.close();
};
// 🟢 NEW: Send Notice to Selected Students' Portals
window.sendBulkNoticeToPortals = async function(isClear = false) {
    const filter = document.getElementById('bulkMsgFilter').value;
    let text = document.getElementById('bulkMsgText').value.trim();
    
    if (!isClear && !text) {
        Swal.fire('Error', 'Message cannot be empty. Please write something to send.', 'error');
        return;
    }

    if (isClear) {
        text = ""; // Clear button চাপলে লেখা ফাঁকা করে দেবে
    }

    // টার্গেট স্টুডেন্ট ফিল্টার করা
    let targetStudents = students.filter(s => window.isStudentCurrentlyActive(s));
    if(filter !== 'All') {
        targetStudents = targetStudents.filter(s => s.class_day === filter);
    }

    if(targetStudents.length === 0) {
        Swal.fire('Info', 'No active students found for this selection.', 'info');
        return;
    }

    const confirmText = isClear ? `Clear notice from ${targetStudents.length} student portals?` : `Publish this notice to ${targetStudents.length} student portals?`;
    
    const result = await Swal.fire({
        title: isClear ? 'Clear Notice?' : 'Publish Notice?',
        text: confirmText,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: isClear ? '#ef4444' : '#8b5cf6',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Yes, proceed!'
    });

    if (result.isConfirmed) {
        Swal.fire({
            title: 'Updating Portals...',
            allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
        });

        try {
            const urlParams = new URLSearchParams(window.location.search);
            const user = firebase.auth().currentUser;
            const managerUid = urlParams.get('manager') || (user ? user.uid : DOC_ID);
            
            let batch = db.batch();
            let count = 0;

            targetStudents.forEach(st => {
                // ১. Local Array আপডেট করা (যাতে সাথে সাথে রিফ্রেশ হয়)
                const studentIndex = students.findIndex(s => s.id === st.id);
                if (studentIndex > -1) {
                    students[studentIndex].personal_notice = text;
                }
                
                // ২. Firebase Batch Update-এ যোগ করা
                const studentRef = db.collection(COLLECTION_NAME).doc(managerUid).collection('students').doc(String(st.id));
                batch.update(studentRef, { personal_notice: text });
                count++;
            });

            // ৩. একসাথে সব ডাটাবেসে সেভ করা (সুপার ফাস্ট)
            await batch.commit();
            
            document.getElementById('bulkMsgText').value = '';
            closeModal('bulkMsgModal');

            Swal.fire('Success', isClear ? `Notice cleared for ${count} students!` : `Notice published to ${count} portals successfully!`, 'success');
            
        } catch (error) {
            console.error("Error publishing bulk notice:", error);
            Swal.fire('Error', 'Failed to publish notice. Check your internet connection.', 'error');
        }
    }
};

// ==========================================
// 🟢 14 DAYS ABSENT ALERT LOGIC 
// ==========================================

window.sendAbsentAlertMsg = function(type, studentId, days) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const msgBody = `Dear ${student.name},\n\nWe noticed you haven't attended your ${student.class || 'Music'} classes for the last ${days} days. Please let us know if everything is alright and when you plan to resume your classes.\n\nRegards,\nSrikanta Banerjee\n(${instName})`;
    
    // ... ওপরের msgBody তৈরির কোড ঠিক থাকবে ...

    // 🟢 মাস্টার ফাংশন কল করা হলো
    window.choosePhoneAndSend(student, type, msgBody);
};

window.markAbsentContacted = async function(studentId) {
    const studentIndex = students.findIndex(s => s.id === studentId);
    if (studentIndex === -1) return;

    // বর্তমান তারিখটি সেভ করে রাখছি, যাতে পরের ১৪ দিন আর না দেখায়
    students[studentIndex].last_absent_contacted = new Date().toISOString().split('T')[0];

    // Background Firebase Sync
    const user = firebase.auth().currentUser;
    const urlParams = new URLSearchParams(window.location.search);
    const targetUid = urlParams.get('manager') || (user ? user.uid : DOC_ID);

    if (user || urlParams.get('manager')) {
        db.collection(COLLECTION_NAME).doc(targetUid).collection('students').doc(String(studentId)).update({
            last_absent_contacted: students[studentIndex].last_absent_contacted
        }).catch(e => console.log(e));
    }

    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Marked as Contacted!', showConfirmButton: false, timer: 1500 });
    renderDashboard(); // সাথে সাথে ড্যাশবোর্ড আপডেট হবে
};
// ==========================================
// 🟢 LIVE CLASS LOGIC (GOOGLE MEET - 404 FIX)
// ==========================================

window.activeMeetLink = null;

// --- ১. MANAGER (TEACHER) SIDE ---
window.openStartLiveClassModal = function() {
    const activeSt = students.filter(s => window.isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));
    
    let cbHtml = `
        <div style="margin-bottom: 15px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; background:var(--bg-input); padding:10px 15px; border-radius:10px; border:1px solid var(--border-color);">
                <label style="cursor:pointer; display:flex; align-items:center; gap:10px; font-weight:bold; font-size:14px; color:var(--text-main);">
                    <input type="checkbox" id="select-all-live" onchange="window.toggleSelectAllStudents(this)" style="width:20px; height:20px; accent-color:var(--primary); cursor:pointer;"> 
                    Select All
                </label>
                <span style="font-size:12px; color:var(--text-muted); font-weight:600;">(${activeSt.length})</span>
            </div>
            
            <input type="text" id="google-meet-link" placeholder="লিংক দিন (যেমন: meet.google.com/abc-xyz)" class="swal2-input" style="width: 100%; margin: 0 0 10px 0; font-size: 14px; box-sizing: border-box; border: 2px solid #10b981;">
            
            <input type="text" id="search-live-student" placeholder="🔍 Search student..." class="swal2-input" onkeyup="filterLiveStudentList()" style="width: 100%; margin: 0; font-size: 14px; box-sizing: border-box;">
        </div>
    `;

    cbHtml += '<div id="live-student-list-container" style="text-align:left; max-height:200px; overflow-y:auto; border: 1px solid var(--border-color); border-radius: 8px; padding: 5px; background: var(--bg-card);">';
    
    activeSt.forEach(s => {
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        cbHtml += `
        <label class="live-student-item" style="display:flex; align-items:center; padding:10px; border-bottom:1px solid var(--border-color); cursor:pointer; transition: background 0.2s;">
            <input type="checkbox" class="live-student-cb" value="${s.id}" style="width:20px; height:20px; margin-right:12px; accent-color: #10b981; cursor:pointer;" onchange="window.checkSelectAllStatus()">
            <img src="${photoSrc}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid #e2e8f0; margin-right: 12px; flex-shrink: 0;">
            <div style="line-height: 1.2; flex-grow: 1;">
                <span class="live-student-name" style="font-weight: 600; font-size: 14px; color: var(--text-main);">${s.name}</span><br>
                <span style="font-size: 11px; color: var(--text-muted);">${s.class || 'Music'}</span>
            </div>
        </label>`;
    });
    
    if(activeSt.length === 0) cbHtml += `<div style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 13px;">No active students found</div>`;
    cbHtml += '</div>';

    Swal.fire({
        title: 'Start Google Meet Class',
        html: cbHtml,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-video"></i> Start Class',
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#ef4444',
        preConfirm: () => {
            const checked = Array.from(document.querySelectorAll('.live-student-cb:checked')).map(cb => String(cb.value));
            let meetLink = document.getElementById('google-meet-link').value.trim();
            
            if(checked.length === 0) { Swal.showValidationMessage('Please select at least 1 student!'); return false; }
            if(!meetLink) { Swal.showValidationMessage('লিংক দিতে হবে!'); return false; }
            
            // 🟢 404 Error Fix: URL এর শুরুতে https:// না থাকলে নিজে থেকে বসিয়ে নেবে
            if (!meetLink.startsWith('http://') && !meetLink.startsWith('https://')) {
                meetLink = 'https://' + meetLink;
            }
            
            return { students: checked, link: meetLink };
        }
    }).then(res => {
        if(res.isConfirmed) startManagerLiveClass(res.value.students, res.value.link);
    });
};

window.toggleSelectAllStudents = function(source) {
    document.querySelectorAll('.live-student-cb').forEach(cb => cb.checked = source.checked);
};

window.checkSelectAllStatus = function() {
    const allCbs = document.querySelectorAll('.live-student-cb');
    const checkedCbs = document.querySelectorAll('.live-student-cb:checked');
    const selectAllCb = document.getElementById('select-all-live');
    if (selectAllCb) selectAllCb.checked = (allCbs.length === checkedCbs.length);
};

window.filterLiveStudentList = function() {
    const filter = document.getElementById('search-live-student').value.toUpperCase();
    document.querySelectorAll('.live-student-item').forEach(item => {
        const name = item.querySelector('.live-student-name').textContent.toUpperCase();
        item.style.display = (name.indexOf(filter) > -1) ? "flex" : "none";
    });
};

window.startManagerLiveClass = async function(studentIds, meetLink) {
    const user = firebase.auth().currentUser;
    if(!user) { Swal.fire('Error', 'Please login to start class.', 'error'); return; }
    
    try {
        await db.collection('music_classes').doc(user.uid).collection('live_sessions').doc('current_class').set({
            meetLink: meetLink, 
            allowed_students: studentIds, 
            active: true,
            timestamp: new Date().toISOString() 
        });

        document.getElementById('endClassBtn').style.display = 'block';
        window.open(meetLink, '_blank');
        
        Swal.fire({
            toast: true, position: 'top-end', icon: 'success', title: 'Class Started & Link Sent!', showConfirmButton: false, timer: 2000
        });
    } catch (e) {
        console.error("Firebase Error:", e);
        Swal.fire('Database Error', 'Please check internet connection.', 'error'); 
    }
};

window.endLiveClassManager = async function() {
    const user = firebase.auth().currentUser;
    try {
        if(user) await db.collection('music_classes').doc(user.uid).collection('live_sessions').doc('current_class').delete();
    } catch(e) {}
    
    document.getElementById('endClassBtn').style.display = 'none';
    Swal.fire('Ended', 'Class ended and notification removed.', 'success');
};

// --- ২. STUDENT PORTAL SIDE (Final Fixed) ---
window.listenForLiveClassesStudent = function(managerUid, studentId) {
    db.collection('music_classes').doc(managerUid).collection('live_sessions').doc('current_class').onSnapshot((doc) => {
        const data = doc.data();
        const joinArea = document.getElementById('studentJoinArea');
        const strStudentId = String(studentId); 
        
        if (data && data.active && data.allowed_students && data.allowed_students.includes(strStudentId)) {
            window.activeMeetLink = data.meetLink;
            
            if(joinArea) {
                joinArea.style.display = 'block';
                if (navigator.vibrate) navigator.vibrate([200, 100, 200]); 
                
                const joinBtn = joinArea.querySelector('button');
                if(joinBtn) {
                    // বাটন ডিজাইন আপডেট (ভাঙা ইমেজ রিমুভড)
                    joinBtn.innerHTML = '<i class="fas fa-video" style="margin-right:10px; color:#10b981;"></i> Join Google Meet';
                    joinBtn.style.background = '#ffffff'; 
                    joinBtn.style.color = '#1e293b';
                    joinBtn.style.fontWeight = 'bold';
                    joinBtn.style.border = '2px solid #10b981';
                    
                    // পুরানো ক্লিক ইভেন্ট ডিলিট করে নতুন করে সেট করা
                    joinBtn.onclick = null;
                    joinBtn.onclick = function() {
                        if (window.activeMeetLink) {
                            let finalLink = window.activeMeetLink.trim();
                            // লিংকে https:// না থাকলে অ্যাড করে নেবে
                            if (!finalLink.startsWith('http')) {
                                finalLink = 'https://' + finalLink;
                            }
                            window.open(finalLink, '_blank');
                        } else {
                            Swal.fire('Error', 'No valid link found!', 'error');
                        }
                    };
                }
            }
        } else {
            window.activeMeetLink = null;
            if(joinArea) joinArea.style.display = 'none';
        }
    }, (error) => {
        console.log("Error: ", error);
    });
};
// 🟢 MANAGER: অ্যাপ রিস্টার্ট করলেও 'End Class' বাটন ধরে রাখার লজিক
firebase.auth().onAuthStateChanged((user) => {
    // ম্যানেজার যদি লগইন করা থাকে, তবেই চেক করবে
    if (user) {
        // রিয়েল-টাইমে ডেটাবেস চেক করবে কোনো ক্লাস চলছে কিনা
        db.collection('music_classes').doc(user.uid).collection('live_sessions').doc('current_class').onSnapshot((doc) => {
            const endBtn = document.getElementById('endClassBtn');
            if (endBtn) {
                // যদি ডেটাবেসে ক্লাস অ্যাক্টিভ থাকে, তবে বাটনটি দেখাবে
                if (doc.exists && doc.data().active) {
                    endBtn.style.display = 'block'; 
                } else {
                    // ক্লাস না থাকলে বাটন লুকাবে
                    endBtn.style.display = 'none';  
                }
            }
        });
    }
});
// 🟢 প্রেজেন্ট গোনার ফাংশন
window.getPresentCountForMonth = function(studentId, monthStr) {
    let count = 0;
    for (const date in attendance) {
        if (date.startsWith(monthStr)) {
            const entry = attendance[date][studentId];
            const status = (typeof entry === 'object' && entry !== null) ? entry.status : entry;
            if (status === 'present') count++;
        }
    }
    return count;
};

// 🟢 ১০ তারিখ পার হয়েছে কি না চেক করার ফাংশন
window.isPastDueDate = function(monthStr) {
    const dueDate = 10; 
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const today = now.getDate();
    const [y, m] = monthStr.split('-').map(Number);
    
    if (y < currentYear) return true; 
    if (y === currentYear && m < currentMonth) return true; 
    if (y === currentYear && m === currentMonth && today > dueDate) return true; 
    return false;
};
// =====================================================================
// 🟢 MAGIC FIX: DASHBOARD MONTHLY/YEARLY DUE & DEFAULTERS LIST ACCURACY
// =====================================================================

window.getDueMonthsList = function(studentId) { 
    const s = students.find(x => x.id === studentId); 
    if (!s) return []; 
    const dueMonths = []; 
    const now = new Date(); 
    let iterDate = new Date(s.joining_date);
    if(isNaN(iterDate.getTime())) return [];
    iterDate.setDate(1);
    while (iterDate <= now) { 
        const y = iterDate.getFullYear(); 
        const m = iterDate.getMonth() + 1; 
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`; 
        if (window.wasStudentActiveDuringMonth(s, monthStr) && fees[monthStr]?.[studentId]?.status !== 'paid') { 
            if (window.getCalculatedDueAmount(s, monthStr) > 0) {
                dueMonths.push(formatMonthYear(monthStr)); 
            }
        } 
        iterDate.setMonth(iterDate.getMonth() + 1); 
    } 
    return dueMonths; 
};

window.getOldestUnpaidMonth = function(studentId, selectedMonthStr) {
    const s = students.find(x => x.id === studentId);
    if (!s) return selectedMonthStr;
    let iterDate = new Date(s.joining_date);
    if(isNaN(iterDate.getTime())) return selectedMonthStr;
    iterDate.setDate(1); 
    const targetDate = new Date(selectedMonthStr + '-01');
    while (iterDate <= targetDate) {
        const y = iterDate.getFullYear();
        const m = iterDate.getMonth() + 1;
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`;
        if (window.wasStudentActiveDuringMonth(s, monthStr)) {
            if (fees[monthStr]?.[studentId]?.status !== 'paid' && window.getCalculatedDueAmount(s, monthStr) > 0) {
                return monthStr; 
            }
        }
        iterDate.setMonth(iterDate.getMonth() + 1);
    }
    return selectedMonthStr; 
};

// 🟢 ১. একটি মাস্টার ডিউ ক্যালকুলেটর (সবার জন্য)
window.getCalculatedDueAmount = function(student, monthStr) {
    const presentDays = window.getPresentCountForMonth(student.id, monthStr);
    const feeType = student.fee_type || 'monthly';
    const isPastDue = window.isPastDueDate(monthStr);
    const defaultFeeVal = (typeof DEFAULT_FEE !== 'undefined') ? DEFAULT_FEE : 500;
    
    if (feeType === 'per_class') {
        return presentDays > 0 ? presentDays * (student.fee_amount || 0) : 0;
    } else {
        return (presentDays > 0 || isPastDue) ? (student.fee_amount || defaultFeeVal) : 0;
    }
};

// 🟢 ২. Yearly Breakdown আপডেট
window.showYearlyBreakdown = function(type, year, activeOnly = false) {
    let reportData = [];
    students.forEach(student => {
        if (type === 'due' && activeOnly && !window.isStudentCurrentlyActive(student)) return;

        let monthsDetails = [];
        let studentTotal = 0;

        for(let i=1; i<=12; i++) {
             const monthStr = `${year}-${i.toString().padStart(2, '0')}`;
             const monthName = new Date(year, i-1).toLocaleString('default', { month: 'short' });

             if (window.wasStudentActiveDuringMonth(student, monthStr)) {
                 if (type === 'collected') {
                     if (fees[monthStr]?.[student.id]?.status === 'paid') {
                         const amt = fees[monthStr][student.id].amount;
                         monthsDetails.push(`${monthName}: ₹${amt}`);
                         studentTotal += amt;
                     }
                 } else if (type === 'due') {
                     if (fees[monthStr]?.[student.id]?.status !== 'paid') {
                         const dueAmt = window.getCalculatedDueAmount(student, monthStr);
                         if (dueAmt > 0) {
                             monthsDetails.push(`${monthName}: ₹${dueAmt}`);
                             studentTotal += dueAmt;
                         }
                     }
                 }
             }
        }
        if (studentTotal > 0) reportData.push({ student, months: monthsDetails, total: studentTotal });
    });

    reportData.sort((a, b) => b.total - a.total);
    const title = type === 'collected' ? `Collected Breakdown (${year})` : `Due Breakdown (${year})`;
    document.getElementById('classStudentsTitle').textContent = title;
    const tableBody = document.querySelector('#classStudentsTable tbody');
    const tableHead = document.querySelector('#classStudentsTable thead tr');

    tableHead.innerHTML = '<th>Student</th><th>Monthly Breakdown</th><th>Total</th>';
    tableBody.innerHTML = '';

    if(reportData.length === 0) {
         tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">No data found for this year.</td></tr>';
    } else {
        reportData.forEach(item => {
            const breakdownHtml = item.months.map(m => `<span style="font-size:11px; display:inline-block; background:var(--bg-input); padding:2px 5px; margin:2px; border-radius:4px; border:1px solid var(--border-color);">${m}</span>`).join(' ');
            tableBody.innerHTML += `<tr><td>${window.getStudentHtml(item.student)}</td><td>${breakdownHtml}</td><td style="font-weight:bold; color:${type==='collected'?'var(--success)':'var(--danger)'}">₹${item.total}</td></tr>`;
        });
    }
    document.getElementById('classStudentsModal').style.display = 'flex';
};

// 🟢 ৩. Report Generate আপডেট
window.generateReport = function() { 
    const type = document.getElementById('reportType').value; 
    const summaryEl = document.getElementById('reportSummary'); 
    const tableEl = document.getElementById('reportTable'); 
    const searchBoxEl = document.getElementById('reportSearchBox'); 
    const tableHead = tableEl.querySelector('thead'); 
    const tableBody = tableEl.querySelector('tbody'); 
    const exportBtn = document.getElementById('exportReportBtn'); 
    
    tableHead.innerHTML = ''; tableBody.innerHTML = ''; 
    summaryEl.style.display = 'flex'; tableEl.style.display = 'table'; 
    searchBoxEl.style.display = 'block'; exportBtn.style.display = 'inline-block'; 
    
    let totalCollected = 0, totalDue = 0, collectedCount = 0, dueCount = 0; 
    
    if (type === 'monthly') { 
        const month = document.getElementById('reportMonth').value; 
        if (!month) return; 
        
        tableHead.innerHTML = `<tr><th>Student Name</th><th>Status</th><th>Amount</th><th>Action</th></tr>`; 
        
        students.forEach(student => { 
            if (!window.wasStudentActiveDuringMonth(student, month)) return; 
            
            const feeRecord = fees[month]?.[student.id]; 
            let status = 'Pending', amount = `₹0`, rowClass = 'pending'; 
            
            if (feeRecord?.status === 'paid') { 
                status = `Paid on ${new Date(feeRecord.date).toLocaleDateString('en-IN')}`; 
                amount = `₹${feeRecord.amount}`; rowClass = 'paid'; 
                totalCollected += feeRecord.amount; collectedCount++; 
            } else { 
                const dueAmt = window.getCalculatedDueAmount(student, month);
                if (dueAmt > 0) {
                    status = 'Due'; amount = `₹${dueAmt}`; rowClass = 'unpaid'; 
                    totalDue += dueAmt; dueCount++; 
                }
            } 
            
            if (status !== 'Pending') {
                tableBody.innerHTML += `<tr class="${rowClass}"><td>${window.getStudentHtml(student)}</td><td>${status}</td><td>${amount}</td><td class="action-buttons">${status === 'Due' ? (typeof window.getContactButtons === 'function' ? window.getContactButtons(student.id, month) : '') : ''}</td></tr>`; 
            }
        }); 
        
        summaryEl.innerHTML = `<div onclick="showFeeBreakdown('collected', '${month}')" style="cursor:pointer; border:1px solid var(--success);"><h4>Total Collected</h4><p class="summary-collected">₹${totalCollected} <span style="font-size:12px; color:var(--text-muted); display:block;">(${collectedCount} Students)</span></p></div><div onclick="showFeeBreakdown('due', '${month}')" style="cursor:pointer; border:1px solid var(--danger);"><h4>Total Due</h4><p class="summary-due">₹${totalDue} <span style="font-size:12px; color:var(--text-muted); display:block;">(${dueCount} Students)</span></p></div>`; 
        
    } else if (type === 'yearly') { 
        const year = document.getElementById('reportYear').value; 
        if (!year) return; 
        
        tableHead.innerHTML = `<tr><th>Student</th><th>Monthly History</th><th>Summary</th></tr>`; 
        
        students.forEach(student => { 
            let studentTotalPaid = 0, studentTotalDue = 0;
            let historyHtml = '', hasActivityInYear = false; 

            for(let i=1; i<=12; i++) { 
                const monthStr = `${year}-${i.toString().padStart(2, '0')}`; 
                const monthName = new Date(year, i-1).toLocaleString('default', { month: 'short' });

                if (window.wasStudentActiveDuringMonth(student, monthStr)) { 
                    hasActivityInYear = true; 
                    
                    if (fees[monthStr]?.[student.id]?.status === 'paid') { 
                        const amt = fees[monthStr][student.id].amount;
                        studentTotalPaid += amt; 
                        historyHtml += `<span style="font-size:11px; color:var(--success); margin-right:5px;">${monthName}: ₹${amt} <i class="fas fa-check"></i></span><br>`;
                    } else { 
                        const dueAmt = window.getCalculatedDueAmount(student, monthStr);
                        if (dueAmt > 0) {
                            studentTotalDue += dueAmt;
                            historyHtml += `<span style="font-size:11px; color:var(--danger); margin-right:5px;">${monthName}: ₹${dueAmt} (Due)</span><br>`;
                        } else {
                            historyHtml += `<span style="font-size:11px; color:var(--text-muted); margin-right:5px;">${monthName}: -</span><br>`;
                        }
                    } 
                } 
            } 
            
            if(hasActivityInYear) { 
                totalCollected += studentTotalPaid; totalDue += studentTotalDue; 
                if (studentTotalPaid > 0) collectedCount++; 
                if (studentTotalDue > 0) dueCount++; 
                
                tableBody.innerHTML += `<tr><td>${window.getStudentHtml(student)}</td><td style="line-height:1.4;">${historyHtml || '<span style="color:var(--text-muted);">No Activity</span>'}</td><td><div style="font-size:12px;"><div style="color:var(--success); font-weight:bold;">Paid: ₹${studentTotalPaid}</div><div style="color:var(--danger); font-weight:bold; margin-top:2px;">Due: ₹${studentTotalDue}</div></div></td></tr>`; 
            } 
        }); 
        
        summaryEl.innerHTML = `<div onclick="showYearlyBreakdown('collected', '${year}')" style="cursor:pointer; border:1px solid var(--success);"><h4>Total Collected</h4><p class="summary-collected">₹${totalCollected} <span style="font-size:12px; color:var(--text-muted); display:block;">(${collectedCount} Students)</span></p></div><div onclick="showYearlyBreakdown('due', '${year}')" style="cursor:pointer; border:1px solid var(--danger);"><h4>Total Due</h4><p class="summary-due">₹${totalDue} <span style="font-size:12px; color:var(--text-muted); display:block;">(${dueCount} Students)</span></p></div>`; 
    } 
};

// 🟢 ৪. Report PDF Export আপডেট
window.exportReportPDF = function() { 
    const type = document.getElementById('reportType').value; const { jsPDF } = window.jspdf; const doc = new jsPDF(); let y = 20; 
    doc.setFontSize(16); doc.setFont("helvetica", "bold"); doc.text((typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes'), 105, y, {align: "center"}); y += 10; 
    
    if (type === 'monthly') { 
        const month = document.getElementById('reportMonth').value; if(!month) return; 
        doc.setFontSize(12); doc.text(`Monthly Report: ${window.formatMonthYear(month)}`, 105, y, {align: "center"}); y += 15; 
        doc.setFontSize(10); doc.setFont("helvetica", "bold"); 
        doc.text("Student Name", 15, y); doc.text("Status", 80, y); doc.text("Amount", 150, y); 
        doc.line(15, y+2, 195, y+2); y += 8; 
        let totalCollected = 0, totalDue = 0; 
        doc.setFont("helvetica", "normal"); 
        
        students.forEach(student => { 
            if (!window.wasStudentActiveDuringMonth(student, month)) return; 
            const feeRecord = fees[month]?.[student.id]; 
            let status = 'Pending', amount = '0'; 
            
            if (feeRecord?.status === 'paid') { 
                status = `Paid (${feeRecord.mode || 'Cash'})`; amount = `${feeRecord.amount}`; totalCollected += feeRecord.amount; 
                doc.text(student.name, 15, y); doc.text(status, 80, y); doc.text(amount, 150, y); y += 6;
            } else { 
                const dueAmt = window.getCalculatedDueAmount(student, month);
                if (dueAmt > 0) {
                    status = 'Due'; amount = `${dueAmt}`; totalDue += dueAmt; 
                    doc.text(student.name, 15, y); doc.text(status, 80, y); doc.text(amount, 150, y); y += 6;
                }
            } 
            if(y > 280) { doc.addPage(); y = 20; } 
        }); 
        
        y += 5; doc.line(15, y, 195, y); y += 8; doc.setFont("helvetica", "bold"); 
        doc.text(`Total Collected: ${totalCollected}`, 15, y); doc.text(`Total Due: ${totalDue}`, 80, y); 
        if (typeof window.addWatermarkAndSignatureToPdf === 'function') window.addWatermarkAndSignatureToPdf(doc); 
        doc.save(`Monthly_Report_${month}.pdf`); 
        
    } else if (type === 'yearly') { 
        const year = document.getElementById('reportYear').value; if(!year) return; 
        doc.setFontSize(12); doc.text(`Yearly Report: ${year}`, 105, y, {align: "center"}); y += 15; 
        doc.setFontSize(10); doc.setFont("helvetica", "bold"); 
        doc.text("Student Name", 15, y); doc.text("Total Paid", 90, y); doc.text("Total Due", 140, y); 
        doc.line(15, y+2, 195, y+2); y += 8; 
        let totalCollected = 0, totalDue = 0;
        doc.setFont("helvetica", "normal"); 
        
        students.forEach(student => { 
            let studentTotal = 0; let studentDue = 0; let hasActivity = false; 
            for(let i=1; i<=12; i++) { 
                const m = `${year}-${i.toString().padStart(2, '0')}`; 
                if (window.wasStudentActiveDuringMonth(student, m)) { 
                    hasActivity = true; 
                    if(fees[m]?.[student.id]?.status === 'paid') {
                        studentTotal += fees[m][student.id].amount; 
                    } else {
                        studentDue += window.getCalculatedDueAmount(student, m);
                    }
                } 
            } 
            if(hasActivity && (studentTotal > 0 || studentDue > 0)) { 
                totalCollected += studentTotal; totalDue += studentDue;
                doc.text(student.name, 15, y); doc.text(`${studentTotal}`, 90, y); doc.text(`${studentDue}`, 140, y); y += 6; 
                if(y > 280) { doc.addPage(); y = 20; } 
            } 
        }); 
        
        y += 5; doc.line(15, y, 195, y); y += 8; doc.setFont("helvetica", "bold"); 
        doc.text(`Grand Total Collected: ${totalCollected}`, 15, y); 
        doc.text(`Grand Total Due: ${totalDue}`, 90, y); 
        if (typeof window.addWatermarkAndSignatureToPdf === 'function') window.addWatermarkAndSignatureToPdf(doc); 
        doc.save(`Yearly_Report_${year}.pdf`); 
    } 
};

// 🟢 ৫. Dashboard PDF Export আপডেট
window.exportDashboardPDF = function() { 
    const activeStudents = students.filter(s => window.isStudentCurrentlyActive(s)); 
    const currentYear = new Date().getFullYear(); 
    const currentMonthStr = `${currentYear}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}`; 
    let monthlyCollected = 0, monthlyDueAmount = 0, yearlyCollected = 0, yearlyDueAmount = 0; 
    
    students.forEach(student => { 
        for (let i = 0; i < 12; i++) { 
            const monthStr = `${currentYear}-${(i + 1).toString().padStart(2, '0')}`; 
            if (window.wasStudentActiveDuringMonth(student, monthStr)) { 
                if (fees[monthStr]?.[student.id]?.status === 'paid') { 
                    if (monthStr === currentMonthStr) monthlyCollected += fees[monthStr][student.id].amount; 
                    yearlyCollected += fees[monthStr][student.id].amount; 
                } else { 
                    const dueAmt = window.getCalculatedDueAmount(student, monthStr);
                    if (dueAmt > 0) {
                        if (monthStr === currentMonthStr) monthlyDueAmount += dueAmt; 
                        yearlyDueAmount += dueAmt; 
                    }
                } 
            } 
        } 
    }); 
    
    // 🟢 ম্যাজিক ফিক্স: স্পেসের সমস্যার জন্য যাতে PDF-এ ডুপ্লিকেট ক্লাস না তৈরি হয়
    const classCounts = activeStudents.reduce((acc, student) => { 
        let className = student.class ? student.class.trim().replace(/\s+/g, ' ') : 'Unassigned'; 
        acc[className] = (acc[className] || 0) + 1; 
        return acc; 
    }, {});
    const { jsPDF } = window.jspdf; const doc = new jsPDF(); let y = 20; doc.setFontSize(18); doc.setFont("helvetica", "bold"); doc.text((typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes'), 105, y, {align: "center"}); y += 10; doc.setFontSize(14); doc.text("Complete Dashboard Report", 105, y, {align: "center"}); y += 8; doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 105, y, {align: "center"}); y += 15; doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.text("Student Statistics", 15, y); y += 7; doc.setFontSize(11); doc.setFont("helvetica", "normal"); doc.text(`Total Students: ${students.length}`, 20, y); y += 6; doc.text(`Active Students: ${activeStudents.length}`, 20, y); y += 6; doc.text(`Inactive Students: ${students.length - activeStudents.length}`, 20, y); y += 12; doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.text("Financial Overview", 15, y); y += 7; doc.setFontSize(11); doc.setFont("helvetica", "normal"); doc.text(`Current Month (${window.formatMonthYear(currentMonthStr)}) Collected: Rs. ${monthlyCollected}`, 20, y); y += 6; doc.text(`Current Month Due: Rs. ${monthlyDueAmount}`, 20, y); y += 6; doc.text(`Yearly Collected: Rs. ${yearlyCollected}`, 20, y); y += 6; doc.text(`Yearly Due: Rs. ${yearlyDueAmount}`, 20, y); y += 12; doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.text("Class Strength", 15, y); y += 7; doc.setFontSize(11); doc.setFont("helvetica", "normal"); Object.entries(classCounts).sort().forEach(([className, count]) => { doc.text(`${className}: ${count} students`, 20, y); y += 6; }); 
    if (typeof window.addWatermarkAndSignatureToPdf === 'function') window.addWatermarkAndSignatureToPdf(doc); 
    doc.save(`Dashboard_Full_Report_${currentMonthStr}.pdf`); 
};
window.showSalesBreakdown = function(year, month) {
    let reportSales = salesDataArray.filter(s => {
        const sDate = new Date(s.date);
        const sYear = sDate.getFullYear().toString();
        const sMonth = (sDate.getMonth() + 1).toString().padStart(2, '0');
        
        const matchYear = (year === 'Lifetime' || sYear === year);
        const matchMonth = (month === 'All' || sMonth === month);
        
        return matchYear && matchMonth; 
    });

    if (reportSales.length === 0) {
        Swal.fire('No Data', 'No sales found for this period.', 'info');
        return;
    }

    let listHtml = '<div style="max-height: 70vh; overflow-y: auto; text-align: left; padding: 5px; background: transparent;">';
    let totalSales = 0;
    let totalDue = 0;

    reportSales.forEach(sale => {
        totalSales += sale.price;
        totalDue += sale.due;
        
        const dateStr = new Date(sale.date).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'});
        
        let itemsString = '';
        if (sale.cart && sale.cart.length > 0) {
            itemsString = sale.cart.map(c => `${c.name} (x${c.qty} - ₹${c.price})`).join(', ');
        } else {
            itemsString = `${sale.item} (₹${sale.price})`;
        }

        let historyHtml = '';
        if (sale.paymentHistory && sale.paymentHistory.length > 0) {
            historyHtml += `<div style="margin-top: 15px; border: 1px dashed var(--border-color); padding: 12px; border-radius: 8px; background: var(--bg-body);">`;
            sale.paymentHistory.forEach((hist) => {
                const pDate = new Date(hist.date).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'});
                historyHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 4px;">
                    <span style="color: var(--text-main); font-size: 14px;"><i class="fas fa-check-circle" style="color:#10b981; margin-right:5px;"></i>Paid (${pDate})</span>
                    <strong style="color: var(--text-main); font-size: 14px;">₹${hist.amount}</strong>
                </div>`;
            });
            historyHtml += `</div>`;
        }

        listHtml += `
            <div style="background: var(--bg-input); padding: 20px; border-radius: 16px; margin-bottom: 15px; border: 1px solid var(--border-color); box-shadow: 0 4px 10px rgba(0,0,0,0.05);">

                <!-- Name -->
                <h3 style="margin: 0 0 12px 0; color: var(--text-main); font-size: 18px; font-weight: 900; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">${sale.studentName}</h3>

                <!-- Items and Date -->
                <div style="font-size: 13px; color: var(--primary); line-height: 1.6; font-weight: 600;">
                    ${itemsString} &nbsp;|&nbsp; <span style="color: var(--text-muted);"><i class="far fa-calendar-alt" style="color:#ef4444;"></i> ${dateStr}</span>
                </div>

                <!-- Payment History Box -->
                ${historyHtml}

                <!-- Totals -->
                <div style="margin-top: 20px; font-size: 17px; font-weight: 900; color: var(--text-main);">
                    Total: ₹${sale.price}
                </div>

                <div style="margin-top: 12px; font-size: 15px; font-weight: 800; color: #10b981;">
                    Paid: ₹${sale.paid}
                </div>

                <div style="margin-top: 10px;">
                    <span style="background: ${sale.due > 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)'}; color: ${sale.due > 0 ? '#ef4444' : '#10b981'}; padding: 4px 10px; border-radius: 6px; font-size: 15px; font-weight: bold;">
                        Due: ₹${sale.due}
                    </span>
                </div>

                <!-- Action Buttons -->
                <div style="display: flex; gap: 6px; justify-content: space-evenly; align-items: center; margin-top: 15px; border-top: 1px dashed var(--border-color); padding-top: 15px; width: 100%; box-sizing: border-box;">
                    <button onclick="window.resendSaleReceipt(${sale.id})" title="Receipt" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; background:#8b5cf6; color:#fff; border:none; border-radius:6px; font-size:14px; box-shadow: 0 2px 4px rgba(139, 92, 246, 0.3); cursor:pointer; flex: 1; max-width: 35px;"><i class="fas fa-file-pdf"></i></button>
                    
                    <button onclick="window.editSaleRecord(${sale.id})" title="Edit" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; background:#f59e0b; color:#fff; border:none; border-radius:6px; font-size:14px; box-shadow: 0 2px 4px rgba(245, 158, 11, 0.3); cursor:pointer; flex: 1; max-width: 35px;"><i class="fas fa-edit"></i></button>
                    
                    <button onclick="window.deleteSaleRecord(${sale.id})" title="Delete" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; background:#ef4444; color:#fff; border:none; border-radius:6px; font-size:14px; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.3); cursor:pointer; flex: 1; max-width: 35px;"><i class="fas fa-trash"></i></button>
                    
                    <button onclick="window.sendSaleWhatsApp(${sale.id})" title="WA" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; background:#25D366; color:#fff; border:none; border-radius:6px; font-size:16px; box-shadow: 0 2px 4px rgba(37, 211, 102, 0.3); cursor:pointer; flex: 1; max-width: 35px;"><i class="fab fa-whatsapp"></i></button>
                    
                    <button onclick="window.sendSaleSMS(${sale.id})" title="SMS" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; background:#0ea5e9; color:#fff; border:none; border-radius:6px; font-size:14px; box-shadow: 0 2px 4px rgba(14, 165, 233, 0.3); cursor:pointer; flex: 1; max-width: 35px;"><i class="fas fa-sms"></i></button>
                    
                    <button onclick="window.callBuyer(${sale.id})" title="Call" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; background:#059669; color:#fff; border:none; border-radius:6px; font-size:14px; box-shadow: 0 2px 4px rgba(5, 150, 105, 0.3); cursor:pointer; flex: 1; max-width: 35px;"><i class="fas fa-phone-alt"></i></button>
                </div>

            </div>
        `;
    });

    listHtml += `
        <div style="display: flex; gap: 8px; margin-top: 10px;">
            <div style="flex: 1; background: rgba(14, 165, 233, 0.15); color: #0ea5e9; padding: 10px; border-radius: 8px; text-align: center; border: 1px solid rgba(14, 165, 233, 0.35);">
                <div style="font-size:10px; font-weight:bold; text-transform:uppercase;">Total Sales</div>
                <div style="font-size:16px; font-weight:900;">₹${totalSales}</div>
            </div>
            <div style="flex: 1; background: rgba(239, 68, 68, 0.15); color: #ef4444; padding: 10px; border-radius: 8px; text-align: center; border: 1px solid rgba(239, 68, 68, 0.35);">
                <div style="font-size:10px; font-weight:bold; text-transform:uppercase;">Total Due</div>
                <div style="font-size:16px; font-weight:900;">₹${totalDue}</div>
            </div>
        </div>
    </div>`;

    Swal.fire({
        title: '<span style="color: var(--primary); font-weight:900;">Sales History</span>',
        html: listHtml,
        showConfirmButton: true,
        confirmButtonText: 'Close',
        confirmButtonColor: '#ef4444',
        width: '95%',
        padding: '0 0 15px 0',
        background: 'var(--bg-card)',
        color: 'var(--text-main)',
        allowOutsideClick: false
    });
};
// 🟢 NEW: Profit Breakdown Report (Fixed Decimals & Added Due Display)
window.showProfitBreakdown = function(year, month) {
    let reportSales = salesDataArray.filter(s => {
        const sDate = new Date(s.date);
        const sYear = sDate.getFullYear().toString();
        const sMonth = (sDate.getMonth() + 1).toString().padStart(2, '0');
        
        const matchYear = (year === 'Lifetime' || sYear === year);
        const matchMonth = (month === 'All' || sMonth === month);
        
        // সব সেল দেখাবে (Due থাকলেও)
        return matchYear && matchMonth; 
    });

    if (reportSales.length === 0) {
        Swal.fire('No Data', 'No sales found for this period to calculate profit.', 'info');
        return;
    }

    let listHtml = '<div style="max-height: 60vh; overflow-y: auto; text-align: left; padding: 5px;">';
    let totalProfit = 0;

    reportSales.forEach(sale => {
        let totalBuyPrice = 0;
        let itemsHtml = '';
        
        if (sale.cart && sale.cart.length > 0) {
            sale.cart.forEach(cItem => { 
                let bPrice = cItem.buyPrice || 0;
                totalBuyPrice += bPrice; 
                itemsHtml += `<div style="font-size: 11.5px; color: var(--text-muted); display:flex; justify-content:space-between;"><span>• ${cItem.name} (x${cItem.qty})</span> <span>[Buy: ₹${parseFloat(bPrice).toFixed(2)}]</span></div>`;
            });
        }
        
        // প্রফিট ক্যালকুলেশন
        let profit = sale.paid - totalBuyPrice;
        totalProfit += profit;
        const dateStr = new Date(sale.date).toLocaleDateString('en-IN');
        
        // পয়েন্টের পর ২টো সংখ্যার জন্য toFixed(2) ব্যবহার করা হলো
        let displayBuyPrice = parseFloat(totalBuyPrice).toFixed(2);
        let displayPaid = parseFloat(sale.paid).toFixed(2);
        let displayItemProfit = parseFloat(Math.abs(profit)).toFixed(2);
        
        // 🟢 Due দেখানোর লজিক
        let dueHtml = '';
        if (sale.due > 0) {
            dueHtml = `<div style="color:var(--warning); font-weight:700; font-size:12px; margin-top:3px;">Due: ₹${parseFloat(sale.due).toFixed(2)}</div>`;
        }

        listHtml += `
            <div style="background: var(--bg-input); padding: 12px; border-radius: 10px; margin-bottom: 10px; border: 1px solid var(--border-color); box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
                    <strong style="color:var(--text-main); font-size:14px;">${sale.studentName}</strong>
                    <span style="color:var(--text-muted); font-size:11px;">${dateStr}</span>
                </div>
                
                <div style="background: var(--bg-body); padding: 8px; border-radius: 6px; margin-bottom: 8px; border: 1px dashed #cbd5e1;">
                    ${itemsHtml || `<div style="font-size: 11.5px; color: var(--text-muted);">• ${sale.item}</div>`}
                </div>
                
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-color); padding-top: 8px;">
                    <div style="font-size:12px;">
                        <div style="color:var(--danger); font-weight:600;">Total Buy: ₹${displayBuyPrice}</div>
                        <div style="color:var(--primary); font-weight:600;">Total Paid: ₹${displayPaid}</div>
                        ${dueHtml}
                    </div>
                    <div style="text-align:right;">
                        <div style="font-size:10px; font-weight:bold; color:${profit >= 0 ? 'var(--success)' : 'var(--danger)'}; text-transform:uppercase;">${profit >= 0 ? 'Profit' : 'Loss'}</div>
                        <div style="font-size:16px; font-weight:900; color:${profit >= 0 ? '#15803d' : '#b91c1c'};">₹${displayItemProfit}</div>
                    </div>
                </div>
            </div>
        `;
    });

    let displayNetProfit = parseFloat(Math.abs(totalProfit)).toFixed(2);

    listHtml += `
        <div style="background: linear-gradient(135deg, ${totalProfit >= 0 ? '#10b981 0%, #059669' : '#ef4444 0%, #b91c1c'} 100%); color: white; padding: 15px; border-radius: 10px; text-align: center; margin-top: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">
            <div style="font-size:12px; font-weight:bold; text-transform:uppercase; letter-spacing:1px;">Net Profit (Cash Flow)</div>
            <div style="font-size:24px; font-weight:900;">${totalProfit < 0 ? '-' : ''}₹${displayNetProfit}</div>
        </div>
    </div>`;

    Swal.fire({
        title: 'Profit Breakdown',
        html: listHtml,
        showConfirmButton: true,
        confirmButtonText: 'Close',
        confirmButtonColor: totalProfit >= 0 ? '#10b981' : '#ef4444',
        width: '95%',
        padding: '15px'
    });
};
// 🟢 লাইভ ক্যালকুলেশন করার জন্য নতুন ফাংশন
window.updateDuePopupCalc = function(totalDue) {
    const payInput = document.getElementById('swal-due-pay');
    const displayDiv = document.getElementById('dynamic-due-display');
    if (!payInput || !displayDiv) return;
    
    let payingNow = parseFloat(payInput.value) || 0;
    let remaining = totalDue - payingNow;
    
    if (remaining > 0) {
        displayDiv.innerHTML = `Remaining Due: ₹${remaining}`;
        displayDiv.style.color = 'var(--danger)'; // লাল রঙ (বাকি থাকলে)
    } else if (remaining < 0) {
        displayDiv.innerHTML = `Return Change: ₹${Math.abs(remaining)}`;
        displayDiv.style.color = '#f59e0b'; // হলুদ/অরেঞ্জ রঙ (কাস্টমারকে ফেরত দেওয়ার জন্য)
    } else {
        displayDiv.innerHTML = `Remaining Due: ₹0 (Fully Paid)`;
        displayDiv.style.color = 'var(--success)'; // সবুজ রঙ (সম্পূর্ণ পেমেন্ট হলে)
    }
};

window.paySaleDue = async function(saleId) {
    const sale = salesDataArray.find(s => String(s.id) === String(saleId));
    if(!sale || sale.due <= 0) return;

    const exactDueAmount = sale.due; 

    const { value: formValues } = await Swal.fire({
        title: 'Pay Due Amount',
        html: `
            <div style="text-align:left; font-size:14px; margin-bottom:15px; background: var(--bg-input); padding: 15px; border-radius: 8px; border: 1px dashed var(--border-color);">
                <div style="margin-bottom: 5px;"><strong>Customer:</strong> <span style="color:var(--primary); font-weight:bold;">${sale.studentName}</span></div>
                <div style="margin-bottom: 5px;"><strong>Total Bill:</strong> ₹${sale.price}</div>
                <div style="margin-bottom: 5px; color: var(--success);"><strong>Already Paid:</strong> ₹${sale.paid}</div>
                
                <!-- 🟢 এই অংশটি লাইভ আপডেট হবে -->
                <div id="dynamic-due-display" style="color: var(--success); font-size: 16px; font-weight: bold; margin-top: 10px; border-top: 1px dashed var(--border-color); padding-top: 10px;">
                    Remaining Due: ₹0 (Fully Paid)
                </div>
            </div>
            
            <div style="text-align: left; margin-bottom: 15px;">
                <label style="font-size: 12px; font-weight: bold; color: var(--text-main); display: block; margin-bottom: 5px;">Amount paying now (₹):</label>
                <!-- 🟢 oninput ইভেন্ট অ্যাড করা হলো লাইভ ক্যালকুলেশনের জন্য -->
                <input type="number" id="swal-due-pay" value="${exactDueAmount}" oninput="window.updateDuePopupCalc(${exactDueAmount})" style="width: 100%; height: 45px; border-radius: 8px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-main); font-size: 18px; font-weight: bold; text-align: center; margin: 0; box-sizing: border-box; outline: none;">
            </div>

            <div style="display: flex; gap: 10px; margin-bottom: 10px; text-align: left;">
                <div style="flex: 1;">
                    <label style="font-size: 11px; font-weight: bold; color: var(--text-muted); display: block; margin-bottom: 5px;">Payment Mode</label>
                    <select id="swal-due-mode" class="swal2-input" style="width: 100%; margin: 0; font-size: 14px; padding: 0 10px; height: 40px; box-sizing: border-box; outline:none;">
                        <option value="Cash">Cash</option>
                        <option value="Online">Online / UPI</option>
                    </select>
                </div>
                <div style="flex: 1.5;">
                    <label style="font-size: 11px; font-weight: bold; color: var(--text-muted); display: block; margin-bottom: 5px;">Txn ID / Note (Optional)</label>
                    <input type="text" id="swal-due-note" class="swal2-input" placeholder="Any note or Txn ID..." style="width: 100%; margin: 0; font-size: 14px; padding: 0 10px; height: 40px; box-sizing: border-box; outline:none;">
                </div>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-plus-circle"></i> Add Payment',
        confirmButtonColor: 'var(--success)',
        cancelButtonColor: '#ef4444',
        didOpen: () => {
            // পপআপ খোলার সাথে সাথে একবার ক্যালকুলেট করে নেবে
            window.updateDuePopupCalc(exactDueAmount);
        },
        preConfirm: () => {
            const amt = parseFloat(document.getElementById('swal-due-pay').value);
            const mode = document.getElementById('swal-due-mode').value;
            const note = document.getElementById('swal-due-note').value.trim();

            if (isNaN(amt) || amt <= 0) {
                Swal.showValidationMessage('Please enter a valid amount!');
                return false;
            }
            // (বেশি পেমেন্ট করলে আর আটকে দেবে না, যাতে চেঞ্জ (Change) হিসাব করা যায়)
            return { amt, mode, note };
        }
    });

    if (formValues) {
        let enteredAmount = formValues.amt;
        let payAmount = enteredAmount;
        let returnChange = 0;

        // 🟢 যদি কাস্টমার ডিউ-এর থেকে বেশি টাকা দেয়, তাহলে অতিরিক্ত টাকাটা 'Change' হিসেবে ধরে নেবে
        if (enteredAmount > exactDueAmount) {
            returnChange = enteredAmount - exactDueAmount;
            payAmount = exactDueAmount; // সিস্টেমে শুধুমাত্র ডিউ অংশটুকুই রিসিভ দেখাবে যাতে মাইনাস (-) ডিউ না হয়ে যায়
        }

        sale.paid += payAmount;
        sale.due = sale.price - sale.paid;
        
        // 🟢 পেমেন্ট হিস্ট্রি আপডেট করা (নতুন ডেট, অ্যামাউন্ট, মোড এবং নোট)
        if(!sale.paymentHistory) sale.paymentHistory = [];
        sale.paymentHistory.push({
            date: new Date().toISOString().split('T')[0],
            amount: payAmount,
            mode: formValues.mode,
            note: formValues.note
        });

        // 🟢 শুধুমাত্র Payment History-তে যে মোডে টাকা জমা হয়েছে, সেগুলোই সেভ হবে
        const validModes = [...new Set((sale.paymentHistory || []).map(h => h.mode).filter(Boolean))];
        sale.paymentMode = validModes.join(', ');
        
        if (formValues.note) {
            if (sale.txnNote) {
                sale.txnNote = sale.txnNote + " | " + formValues.note; // আগের নোটের সাথে নতুন নোট যোগ হবে
            } else {
                sale.txnNote = formValues.note;
            }
        }
        
        const index = salesDataArray.findIndex(s => String(s.id) === String(saleId));
        if(index > -1) salesDataArray[index] = sale;

        if (sale.due <= 0 && sale.studentId !== 0 && sale.studentId !== 'guest') {
            window.removeAccessoryDueFromStudent(sale.studentId, sale.id);
        }

        window.syncSalesToFirebase();
        window.renderSalesUI();
        
        // 🟢 সাকসেস মেসেজ (চেঞ্জ থাকলে সেটা উল্লেখ করে দেবে)
        let toastMsg = '₹' + payAmount + ' Added! Remaining Due: ₹' + sale.due;
        if (returnChange > 0) {
            toastMsg = 'Fully Paid! Return Change: ₹' + returnChange;
        }

        Swal.fire({
            toast: true, position: 'top-end', icon: 'success', 
            title: toastMsg, 
            showConfirmButton: false, timer: 3000
        });
        
        setTimeout(() => {
            const student = sale.studentId !== 'guest' && sale.studentId !== 0 ? students.find(st => st.id == sale.studentId) : { name: sale.studentName, phone: sale.guestPhone, class: 'Guest Customer' };
            window.generateSalePDF(sale, student);
        }, 1000);
    }
};



// 🟢 WhatsApp মেসেজ পাঠানোর ফাংশন (স্টুডেন্টের নাম সহ)
window.sendProductQuery = function(itemName) {
    const teacherPhone = "917001471235"; // আপনার নম্বর
    const studentName = window.currentStudentName || "Student"; // স্টুডেন্টের নাম অটোমেটিক নিয়ে নেবে
    
    // মেসেজ টেমপ্লেট
    const msg = `Hello Sir,\n\nI am *${studentName}*.\nI want to buy the following product from the store:\n*${itemName}*\n\nPlease let me know the details.`;
    
    // WhatsApp ওপেন করবে
    window.open(`https://wa.me/${teacherPhone}?text=${encodeURIComponent(msg)}`, '_blank');
};
// 🟢 NEW: Send Product to Student Portal (Searchable UI with Pictures)
window.sendProductToPortal = async function(stockId) {
    const item = window.stockInventory.find(i => String(i.id) === String(stockId));
    if(!item) return;

    let tempActiveStudents = students.filter(s => window.isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));
    let listHtml = window.generatePromoStudentListHtml(tempActiveStudents);

    const { value: formValues, isConfirmed } = await Swal.fire({
        title: 'Share Product to Portal',
        html: `
            <div style="text-align:center; margin-bottom: 15px;">
                <img src="${item.photo || 'https://via.placeholder.com/100?text=📦'}" style="width: 70px; height: 70px; border-radius: 12px; object-fit: cover; border: 2px solid var(--primary); margin-bottom: 5px;">
                <h3 style="margin:0; font-size: 15px; color: var(--text-main);">${item.name}</h3>
            </div>
            
            <input type="text" id="swal-search-promo-student" class="swal2-input" placeholder="🔍 Search student by name..." style="width: 100%; margin: 0 0 10px 0; font-size: 14px; box-sizing: border-box;" onkeyup="window.filterPromoStudentList()">
            
            <input type="hidden" id="selected-promo-target" value="ALL">
            
            <div id="promo-student-list" style="width:100%; max-height: 180px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 8px; background: var(--bg-card); box-shadow: inset 0 2px 4px rgba(0,0,0,0.05); margin-bottom: 15px;">
                <div class="promo-student-item" onclick="window.selectPromoTarget('ALL', this)" style="display:flex; align-items:center; padding: 10px; border-bottom: 1px solid var(--border-color); cursor:pointer; background: rgba(99, 102, 241, 0.1); border-left: 4px solid var(--primary);">
                    <div style="width: 38px; height: 38px; border-radius: 50%; background: var(--primary); color: white; display: flex; align-items: center; justify-content: center; margin-right: 12px; font-size: 18px;"><i class="fas fa-users"></i></div>
                    <div style="font-weight: 600; font-size: 14px; color: var(--text-main);">📢 All Students</div>
                </div>
                ${listHtml}
            </div>

            <label style="font-size:12px; font-weight:bold; color:var(--text-main); display:block; text-align:left; margin-bottom:5px;">Where to show?</label>
            <select id="promo-placement" class="swal2-select" style="width: 100%; margin: 0; font-size: 14px;">
                <option value="BOTH">🛍️ Show in Both (Store & Slider)</option>
                <option value="STORE">🛒 Show in Store Only</option>
                <option value="SLIDER">🖼️ Show in Slider Only</option>
                <option value="REMOVE" style="color:red; font-weight:bold;">🚫 Hide / Remove Product</option>
            </select>
            <div style="font-size:10px; color:var(--danger); font-weight:bold; margin-top:10px; text-align:left;">* By default, new items remain HIDDEN until you share them.</div>
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-paper-plane"></i> Update Portal',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: '#64748b',
        preConfirm: () => {
            return {
                target: document.getElementById('selected-promo-target').value,
                placement: document.getElementById('promo-placement').value
            };
        }
    });

    if(isConfirmed && formValues) {
        const target = formValues.target; 
        const placement = formValues.placement; 

        if(item.store_access === undefined) item.store_access = 'ALL';
        if(item.slider_access === undefined) item.slider_access = (item.promoted || []);

        const grantAccess = (accessProp) => {
            if (target === 'ALL') {
                item[accessProp] = 'ALL';
            } else {
                if (item[accessProp] === 'ALL') item[accessProp] = []; 
                if (!Array.isArray(item[accessProp])) item[accessProp] = [];
                if (!item[accessProp].includes(parseInt(target))) {
                    item[accessProp].push(parseInt(target));
                }
            }
        };

        const revokeAccess = (accessProp) => {
            if (target === 'ALL') {
                item[accessProp] = []; 
            } else {
                if (item[accessProp] === 'ALL') {
                    const allActiveIds = students.filter(st => window.isStudentCurrentlyActive(st)).map(st => st.id);
                    item[accessProp] = allActiveIds.filter(id => id !== parseInt(target));
                } else if (Array.isArray(item[accessProp])) {
                    item[accessProp] = item[accessProp].filter(id => id !== parseInt(target));
                }
            }
        };

        if (placement === 'BOTH') {
            grantAccess('store_access'); grantAccess('slider_access');
            Swal.fire({toast:true, position:'top-end', icon:'success', title:'Added to Store & Slider!', showConfirmButton:false, timer:2000});
        } else if (placement === 'STORE') {
            grantAccess('store_access'); revokeAccess('slider_access');
            Swal.fire({toast:true, position:'top-end', icon:'success', title:'Added to Store Only!', showConfirmButton:false, timer:2000});
        } else if (placement === 'SLIDER') {
            revokeAccess('store_access'); grantAccess('slider_access');
            Swal.fire({toast:true, position:'top-end', icon:'success', title:'Added to Slider Only!', showConfirmButton:false, timer:2000});
        } else if (placement === 'REMOVE') {
            revokeAccess('store_access'); revokeAccess('slider_access');
            Swal.fire({toast:true, position:'top-end', icon:'success', title:'Removed from portal!', showConfirmButton:false, timer:2000});
        }

        item.promoted = item.slider_access; // Keep legacy sync intact
        if(typeof dbSet === 'function') dbSet('stockData', window.stockInventory);
    }
};
// 🟢 NEW: Helper functions for Product Share UI
window.generatePromoStudentListHtml = function(studentsList) {
    let html = '';
    studentsList.forEach(s => {
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        html += `
            <div class="promo-student-item" onclick="window.selectPromoTarget('${s.id}', this)" style="display:flex; align-items:center; padding: 10px; border-bottom: 1px solid var(--border-color); border-left: 4px solid transparent; cursor:pointer; transition: all 0.2s; background: var(--bg-card);">
                <img src="${photoSrc}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid #e2e8f0; margin-right: 12px; flex-shrink: 0;">
                <div style="flex-grow: 1; text-align: left;">
                    <div style="font-weight: 600; font-size: 14px; color: var(--text-main); line-height: 1.2;">${s.name}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">${s.class || 'N/A'}</div>
                </div>
            </div>
        `;
    });
    return html;
};

window.filterPromoStudentList = function() {
    const filter = document.getElementById('swal-search-promo-student').value.toUpperCase();
    const items = document.querySelectorAll('.promo-student-item');
    
    items.forEach((item, index) => {
        // Search করার সময় 'All Students' অপশনটি লুকিয়ে ফেলবে
        if (index === 0 && filter.length > 0) {
            item.style.display = "none";
            return;
        } else if (index === 0) {
            item.style.display = "flex";
            return;
        }
        
        const text = item.textContent || item.innerText;
        if (text.toUpperCase().indexOf(filter) > -1) {
            item.style.display = "flex";
        } else {
            item.style.display = "none";
        }
    });
};

window.selectPromoTarget = function(targetId, divElement) {
    document.getElementById('selected-promo-target').value = targetId;
    const allItems = document.querySelectorAll('.promo-student-item');
    allItems.forEach(item => {
        item.style.backgroundColor = 'var(--bg-card)';
        item.style.borderColor = 'transparent';
    });
    divElement.style.backgroundColor = 'rgba(99, 102, 241, 0.1)'; // Highlight color
    divElement.style.borderColor = 'var(--primary)';
};
// =========================================================================
// 🟢 UNLIMITED MULTIPLE PRODUCT IMAGES UPDATE 🟢
// =========================================================================

window.currentStockImages = [];



window.handleStockImageSelection = function(input) {
    const files = input.files;
    if (!files || files.length === 0) return;

    // 🟢 লিমিট চেক
    const MAX_IMAGES = 5;
    if (window.currentStockImages.length + files.length > MAX_IMAGES) {
        Swal.fire('Warning', `Maximum ${MAX_IMAGES} images allowed.`, 'warning');
        input.value = '';
        return;
    }

    // 🟢 লোডিং শুরু
    Swal.fire({ title: 'Processing...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

    let processed = 0;
    
    // 🟢 ম্যাজিক ফিক্স (FAILSAFE): ৫ সেকেন্ড পর অটোমেটিক লোডিং বন্ধ হয়ে যাবে! আর কখনোই স্ক্রিন আটকে থাকবে না।
    let failSafeTimer = setTimeout(() => {
        Swal.close();
        window.renderTempStockImages();
        input.value = '';
    }, 5000);

    const completeOne = () => {
        processed++;
        if (processed === files.length) {
            clearTimeout(failSafeTimer); // কাজ সফল হলে ৫ সেকেন্ডের টাইমার বন্ধ করে দেবে
            window.renderTempStockImages();
            Swal.close();
            input.value = '';
        }
    };

    for (let i = 0; i < files.length; i++) {
        try {
            let file = files[i];
            let reader = new FileReader();
            reader.onload = function(e) {
                let img = new Image();
                img.onload = function() {
                    try {
                        let canvas = document.createElement('canvas');
                        let ctx = canvas.getContext('2d');
                        
                        let scale = 300 / img.width;
                        if (scale > 1) scale = 1;
                        
                        canvas.width = img.width * scale;
                        canvas.height = img.height * scale;
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        
                        window.currentStockImages.push(canvas.toDataURL('image/jpeg', 0.4));
                        completeOne();
                    } catch (err) {
                        // 🟢 ক্যানভাস ক্র্যাশ করলে অরিজিনাল ছবিটাই নিয়ে নেবে
                        window.currentStockImages.push(e.target.result);
                        completeOne();
                    }
                };
                img.onerror = completeOne; // ছবিতে সমস্যা থাকলে স্কিপ করবে
                img.src = e.target.result;
            };
            reader.onerror = completeOne; // রিড করতে না পারলে স্কিপ করবে
            reader.readAsDataURL(file);
        } catch (err) {
            completeOne();
        }
    }
};

window.renderTempStockImages = function() {
    const container = document.getElementById('stockImagesPreviewContainer');
    if(!container) return;
    
    let html = `
        <div style="position:relative; width:60px; height:60px; border:2px dashed #cbd5e1; border-radius:8px; display:flex; justify-content:center; align-items:center; cursor:pointer; flex-shrink:0; background: var(--bg-body);" onclick="document.getElementById('stockImageInput').click()" title="Add Photos">
            <i class="fas fa-plus" style="color:var(--primary); font-size:20px;"></i>
        </div>
    `;

    window.currentStockImages.forEach((imgBase64, index) => {
        html += `
            <div style="position:relative; width:60px; height:60px; flex-shrink:0; border-radius:8px; border:1px solid var(--border-color);">
                <img src="${imgBase64}" style="width:100%; height:100%; object-fit:cover; border-radius:8px;">
                <div onclick="window.removeTempStockImage(${index})" style="position:absolute; top:-5px; right:-5px; background:red; color:white; border-radius:50%; width:20px; height:20px; display:flex; justify-content:center; align-items:center; cursor:pointer; font-size:12px; font-weight:bold; box-shadow:0 2px 4px rgba(0,0,0,0.3);">&times;</div>
            </div>
        `;
    });
    container.innerHTML = html;
};

window.removeTempStockImage = function(index) {
    window.currentStockImages.splice(index, 1);
    window.renderTempStockImages();
};


window.buildPhotosSliderHtml = function(photos, height, objectFit) {
    if(!photos || photos.length === 0) return `<div style="width: 100%; height: ${height}; background: #e2e8f0; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 15px;"><i class="fas fa-box-open" style="font-size: 50px; color: #94a3b8;"></i></div>`;
    
    if(photos.length === 1) {
        return `<img src="${photos[0]}" style="width: 100%; height: auto; max-height: ${height}; object-fit: ${objectFit}; border-radius: 12px; margin-bottom: 15px; border: 1px solid var(--border-color); background: var(--bg-body);">`;
    }

    let html = `<div style="display:flex; overflow-x:auto; scroll-snap-type: x mandatory; gap:10px; width:100%; padding-bottom:5px; scroll-behavior: smooth; margin-bottom:5px;">`;
    photos.forEach(p => {
        html += `<img src="${p}" style="scroll-snap-align: center; flex-shrink: 0; width: 100%; max-height: ${height}; object-fit: ${objectFit}; border-radius: 12px; border: 1px solid var(--border-color); background: var(--bg-body);">`;
    });
    html += `</div>
    <div style="font-size:11px; color:var(--text-muted); margin-bottom:15px; font-weight:bold; display:flex; justify-content:center; align-items:center; gap:5px;"><i class="fas fa-arrows-alt-h"></i> Swipe to see more images (${photos.length})</div>`;
    return html;
};


window.zoomProductImage = function(photoUrl, name) {
    if (!photoUrl || photoUrl === 'undefined') return;
    
    let existingOverlay = document.getElementById('customImageZoomOverlay');
    if (existingOverlay) document.body.removeChild(existingOverlay);
    
    const overlay = document.createElement('div');
    overlay.id = 'customImageZoomOverlay';
    overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0, 0, 0, 0.9); z-index:9999999; display:flex; flex-direction:column; align-items:center; justify-content:center; backdrop-filter:blur(8px); animation: fadeIn 0.3s ease; padding: 20px; box-sizing: border-box;';
    
    const safeName = name.replace(/\\'/g, "'");
    const item = window.stockInventory.find(i => i.name === safeName);
    let photosToSlide = [];
    if(item && item.photos && item.photos.length > 0) photosToSlide = item.photos;
    else photosToSlide = [photoUrl];

    let sliderHtml = '';
    if(photosToSlide.length === 1) {
        sliderHtml = `<img src="${photosToSlide[0]}" style="max-width:100%; max-height:75vh; border-radius:16px; box-shadow:0 10px 40px rgba(0,0,0,0.5); object-fit: contain;">`;
    } else {
        sliderHtml = `<div style="display:flex; overflow-x:auto; scroll-snap-type: x mandatory; gap:20px; width:100%; max-width:500px; padding-bottom:10px; scroll-behavior: smooth;">`;
        photosToSlide.forEach(p => {
            sliderHtml += `<img src="${p}" style="scroll-snap-align: center; flex-shrink: 0; width: 100%; max-height: 75vh; object-fit: contain; border-radius: 16px; box-shadow:0 10px 40px rgba(0,0,0,0.5);">`;
        });
        sliderHtml += `</div>
        <div style="color:rgba(255,255,255,0.7); font-size:12px; margin-top:10px; display:flex; align-items:center; gap:5px;"><i class="fas fa-exchange-alt"></i> Swipe left or right to view more</div>`;
    }

    overlay.innerHTML = `
        <div onclick="document.body.removeChild(this.parentElement)" style="position:absolute; top:20px; right:20px; color:#fff; font-size:30px; font-weight:bold; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; background: rgba(255,255,255,0.2); border-radius: 50%; z-index: 10; cursor:pointer;">&times;</div>
        ${sliderHtml}
        <div style="color:#fff; margin-top:20px; font-size:20px; font-weight:800; text-align:center; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">${name}</div>
    `;
    document.body.appendChild(overlay);
};

window.viewStockImage = function(photoUrl, name) {
    window.zoomProductImage(photoUrl, name);
};
// =========================================================================
// 🟢 PRODUCT DISCOUNT & MRP DISPLAY UPDATE (PASTE AT BOTTOM) 🟢
// =========================================================================

// 1. Helper function for Price & Discount UI
window.getPriceDisplayHtml = function(price, mrp, isLarge = false) {
    let pSize = isLarge ? '26px' : '16px'; 
    let mSize = isLarge ? '20px' : '13px'; 
    let dSize = isLarge ? '20px' : '13px'; 
    
    let validMrp = parseFloat(mrp);
    let validPrice = parseFloat(price);

    if (!validMrp || validMrp <= validPrice) {
        return `<div style="font-size: ${pSize}; font-weight: 900; color: var(--primary); margin-bottom: ${isLarge ? '25px' : '0'};">₹${validPrice}</div>`;
    }
    const discount = Math.round(((validMrp - validPrice) / validMrp) * 100);
    return `
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: ${isLarge ? '25px' : '0'}; justify-content: ${isLarge ? 'center' : 'flex-start'};">
            <span style="color: #16a34a; font-weight: 900; font-size: ${dSize}; display:flex; align-items:center; gap:3px;"><i class="fas fa-arrow-down"></i>${discount}%</span>
            <span style="color: #64748b; text-decoration: line-through; font-size: ${mSize}; font-weight: 600;">₹${validMrp}</span>
            <span style="font-size: ${pSize}; font-weight: 900; color: var(--text-main);">₹${validPrice}</span>
        </div>
    `;
};

// 2. Add MRP Input in Admin Stock Modal (Keep unlimited image logic)
window.openStockModal = function() {
    const nameInput = document.getElementById('newStockName');
    if (!document.getElementById('stockImageInput')) {
        const formContainer = nameInput.closest('.form-grid') || nameInput.parentElement.parentElement;
        formContainer.style.display = 'flex';
        formContainer.style.flexDirection = 'column';
        formContainer.style.gap = '15px';
        
        formContainer.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
                <label style="font-size: 13px; font-weight: bold; color: var(--text-main); text-align: left;">Item Name</label>
                <input id="newStockName" class="swal2-input" placeholder="e.g. Guitar Strings" style="width: 100%; margin: 0; box-sizing: border-box; font-size: 14px; height: 45px; border-radius: 8px;">
            </div>
            
            <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
                <label style="font-size: 13px; font-weight: bold; color: var(--text-main); text-align: left;">Product Images (Unlimited)</label>
                <div id="stockImagesPreviewContainer" style="display:flex; overflow-x:auto; gap:10px; padding-bottom:5px; align-items: center;">
                    <div style="position:relative; width:60px; height:60px; border:2px dashed #cbd5e1; border-radius:8px; display:flex; justify-content:center; align-items:center; cursor:pointer; flex-shrink:0; background: var(--bg-body);" onclick="document.getElementById('stockImageInput').click()" title="Add Photos">
                        <i class="fas fa-plus" style="color:var(--primary); font-size:20px;"></i>
                    </div>
                </div>
            </div>
            
            <input type="file" id="stockImageInput" accept="image/*" multiple style="display:none;" onchange="window.handleStockImageSelection(this)">
            
            <div style="display: flex; gap: 8px; width: 100%; flex-wrap:wrap;">
                <div style="flex: 1; min-width: 45%;">
                    <label style="font-size: 12px; font-weight: bold; color: var(--text-main); margin-bottom: 6px; display: block; text-align: left;">Buy (₹)</label>
                    <input type="number" id="newStockBuyPrice" class="swal2-input" placeholder="0" style="width: 100%; margin: 0; box-sizing: border-box; font-size: 14px; height: 45px; border-radius: 8px;">
                </div>
                <div style="flex: 1; min-width: 45%;">
                    <label style="font-size: 12px; font-weight: bold; color: var(--text-main); margin-bottom: 6px; display: block; text-align: left;">MRP (Original) ₹</label>
                    <input type="number" id="newStockMrp" class="swal2-input" placeholder="0" style="width: 100%; margin: 0; box-sizing: border-box; font-size: 14px; height: 45px; border-radius: 8px;">
                </div>
                <div style="flex: 1; min-width: 45%;">
                    <label style="font-size: 12px; font-weight: bold; color: var(--text-main); margin-bottom: 6px; display: block; text-align: left;">Sell (Final) ₹</label>
                    <input type="number" id="newStockPrice" class="swal2-input" placeholder="0" style="width: 100%; margin: 0; box-sizing: border-box; font-size: 14px; height: 45px; border-radius: 8px;">
                </div>
                <div style="flex: 1; min-width: 45%;">
                    <label style="font-size: 12px; font-weight: bold; color: var(--text-main); margin-bottom: 6px; display: block; text-align: left;">Qty</label>
                    <input type="number" id="newStockQty" class="swal2-input" placeholder="0" style="width: 100%; margin: 0; box-sizing: border-box; font-size: 14px; height: 45px; border-radius: 8px;">
                </div>
            </div>
            <input type="hidden" id="editStockId">
        `;
    } else {
        document.getElementById('newStockName').value = '';
        document.getElementById('newStockBuyPrice').value = '';
        document.getElementById('newStockMrp').value = '';
        document.getElementById('newStockPrice').value = '';
        document.getElementById('newStockQty').value = '';
        document.getElementById('editStockId').value = '';
        document.getElementById('stockImageInput').value = '';
    }

    window.currentStockImages = [];
    window.renderTempStockImages();
    const btn = document.querySelector('#stockModal .btn-primary');
    if (btn) { btn.innerHTML = '<i class="fas fa-plus"></i> Add / Update Stock'; btn.style.background = ''; }
    window.renderStockTable();
    document.getElementById('stockModal').style.display = 'flex';
};

// 3. Save MRP in Database
window.addStockItem = async function() {
    const name = document.getElementById('newStockName').value.trim();
    const buyPrice = parseFloat(document.getElementById('newStockBuyPrice').value) || 0; 
    const mrp = parseFloat(document.getElementById('newStockMrp').value) || 0; 
    const price = parseFloat(document.getElementById('newStockPrice').value) || 0;
    const qty = parseInt(document.getElementById('newStockQty').value) || 0;
    
    const photosArray = [...window.currentStockImages];
    const primaryPhoto = photosArray.length > 0 ? photosArray[0] : null;
    const editIdInput = document.getElementById('editStockId');
    const editId = editIdInput ? editIdInput.value : '';

    if (!name) { Swal.fire('Error', 'Item name is required', 'error'); return; }
    Swal.fire({ title: 'Saving...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

    try {
        if (editId) {
            const index = window.stockInventory.findIndex(i => String(i.id) === String(editId));
            if (index > -1) {
                window.stockInventory[index] = { ...window.stockInventory[index], name, price, buyPrice, mrp, qty, photos: photosArray, photo: primaryPhoto };
            }
        } else {
            const existingIndex = window.stockInventory.findIndex(i => i.name.toLowerCase() === name.toLowerCase());
            if (existingIndex > -1) {
                window.stockInventory[existingIndex].price = price;
                window.stockInventory[existingIndex].buyPrice = buyPrice;
                window.stockInventory[existingIndex].mrp = mrp;
                window.stockInventory[existingIndex].qty += qty;
                window.stockInventory[existingIndex].photos = photosArray;
                window.stockInventory[existingIndex].photo = primaryPhoto;
            } else {
                window.stockInventory.push({ id: Date.now(), name, price, buyPrice, mrp, qty, photos: photosArray, photo: primaryPhoto });
            }
        }
        await dbSet('stockData', window.stockInventory);
        document.getElementById('stockModal').style.display = 'none';
        window.renderStockTable();
        window.renderInventoryDropdown();
        Swal.fire({toast: true, position: 'top-end', icon: 'success', title: editId ? 'Stock Updated!' : 'Stock Added!', showConfirmButton: false, timer: 1500});
    } catch(err) {
        Swal.fire('Error', 'Failed to save due to Firebase size limit.', 'error');
    }
};

// 4. Load MRP in Edit Mode
window.editStockItem = function(id) {
    const item = window.stockInventory.find(i => String(i.id) === String(id));
    if (!item) return;
    if (!document.getElementById('stockImageInput')) { window.openStockModal(); document.getElementById('stockModal').style.display = 'none'; }

    document.getElementById('newStockName').value = item.name;
    document.getElementById('newStockBuyPrice').value = item.buyPrice || 0;
    document.getElementById('newStockMrp').value = item.mrp || '';
    document.getElementById('newStockPrice').value = item.price;
    document.getElementById('newStockQty').value = item.qty;
    
    if(item.photos && item.photos.length > 0) window.currentStockImages = [...item.photos];
    else if (item.photo) window.currentStockImages = [item.photo];
    else window.currentStockImages = [];
    
    window.renderTempStockImages();
    let editIdInput = document.getElementById('editStockId');
    if(editIdInput) editIdInput.value = item.id;
    const btn = document.querySelector('#stockModal .btn-primary');
    if (btn) { btn.innerHTML = '<i class="fas fa-save"></i> Update Stock Item'; btn.style.background = '#f59e0b'; }
    document.getElementById('stockModal').style.display = 'flex';
};

// ==========================================
// 🟢 STOCK TABLE RENDER (PROFIT & ZERO STOCK FIX)
// ==========================================
window.renderStockTable = function() {
    const tbody = document.getElementById('stockTableBody') || document.getElementById('stockList');
    if (!tbody) return;
    tbody.innerHTML = '';

    const searchInput = document.getElementById('searchStockInput');
    const filterText = searchInput ? searchInput.value.toLowerCase().trim() : '';

    // 🟢 কোনো স্টক ফিল্টার করে বাদ দেওয়া হবে না, স্টক ০ হলেও লিস্টে থাকবে
    const filteredStock = (window.stockInventory || []).filter(item => {
        if (!filterText) return true;
        return (item.name || '').toLowerCase().includes(filterText);
    });

    if (filteredStock.length === 0) {
        tbody.innerHTML = '<tr><td style="text-align:center; padding:15px; color:var(--text-muted); font-size:13px; font-weight:bold;">No items found in stock.</td></tr>';
        return;
    }

    filteredStock.forEach(item => {
        const photoSrc = item.photo ? item.photo : 'https://via.placeholder.com/50?text=📦';
        const safeName = (item.name || '').replace(/'/g, "\\'"); 
        
        const buyPrice = parseFloat(item.buyPrice) || 0;
        const sellPrice = parseFloat(item.price || item.sellPrice) || 0;
        const mrp = parseFloat(item.mrp) || 0;
        const qty = parseInt(item.qty) || 0;

        // 🟢 প্রফিট হিসাব
        const profit = sellPrice - buyPrice;

        // 🟢 স্টক ব্যাজ (০ হলেও ডিলিট হবে না, লাল রঙে ০ pcs দেখাবে)
        let stockBadge = '';
        if (qty > 0) {
            stockBadge = `<span style="background: #fff5f5; color: #ef4444; border: 1px solid #fecaca; padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: bold;">${qty} pcs</span>`;
        } else {
            stockBadge = `<span style="background: #fef2f2; color: #dc2626; border: 1px dashed #ef4444; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 800;">0 pcs (Out of Stock)</span>`;
        }

        // 🟢 লাল বৃত্তের জায়গায় সবুজ রঙের প্রফিট
        let profitHtml = '';
        if (profit >= 0) {
            profitHtml = `<span style="color: #10b981; font-weight: 900; font-size: 13px; margin-left: 8px;">Profit: ₹${profit}</span>`;
        } else {
            profitHtml = `<span style="color: #ef4444; font-weight: 900; font-size: 13px; margin-left: 8px;">Loss: ₹${Math.abs(profit)}</span>`;
        }

        let mrpHtml = (mrp > 0 && mrp > sellPrice) 
            ? `<span style="color: #64748b; text-decoration: line-through; margin-right: 6px; font-weight: 700;">MRP: ₹${mrp}</span>` 
            : '';

        tbody.innerHTML += `
            <tr style="display: block; background: var(--bg-card); padding: 12px; margin-bottom: 10px; border-radius: 12px; border: 1px solid var(--border-color); box-shadow: 0 1px 4px rgba(0,0,0,0.04);">
                <td style="display: block; padding: 0; border: none; text-align: left;">
                    
                    <div style="display: flex; align-items: center; margin-bottom: 8px;">
                        <img src="${photoSrc}" onclick="window.viewStockImage('${item.photo || ''}', '${safeName}')" style="width: 45px; height: 45px; border-radius: 8px; object-fit: cover; border: 1px solid #cbd5e1; margin-right: 12px; cursor: pointer; flex-shrink: 0;" title="Click to view">
                        <div style="font-weight: 800; font-size: 15px; color: var(--text-main); line-height: 1.3;">${item.name}</div>
                    </div>
                    
                    <div style="display: flex; gap: 8px; font-size: 12px; font-weight: bold; align-items: center; margin-bottom: 10px; flex-wrap: wrap;">
                        <span style="color: #1d4ed8; background: #eff6ff; padding: 2px 8px; border-radius: 4px; border: 1px solid #bfdbfe;">Buy: ₹${buyPrice}</span>
                        ${mrpHtml}
                        <span style="color: var(--text-main); font-weight: 800;">Sell: ₹${sellPrice}</span>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed var(--border-color); padding-top: 8px;">
                        <div style="display: flex; align-items: center;">
                            ${stockBadge}
                            ${profitHtml}
                        </div>
                        <div style="display: flex; gap: 6px;">
                            <button onclick="window.editStockItem('${item.id}')" style="background: #f59e0b; color: white; border: none; width: 32px; height: 32px; border-radius: 8px; font-size: 13px; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(245, 158, 11, 0.3);"><i class="fas fa-edit"></i></button>
                            <button onclick="window.deleteStockItem('${item.id}')" style="background: #ef4444; color: white; border: none; width: 32px; height: 32px; border-radius: 8px; font-size: 13px; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.3);"><i class="fas fa-trash"></i></button>
                            <button onclick="window.sendProductToPortal('${item.id}')" title="Send to Portal" style="background: #8b5cf6; color: white; border: none; width: 32px; height: 32px; border-radius: 8px; font-size: 13px; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(139, 92, 246, 0.3);"><i class="fas fa-paper-plane"></i></button>
                        </div>
                    </div>
                </td>
            </tr>
        `;
    });
};
window.renderStockUI = window.renderStockTable;



// ==========================================
// 🟢 PRODUCT DETAILS POPUP (SALES HISTORY) - SAME AS STOCK POPUP
// ==========================================

window.openProductDetailsPopup = function(name, sellPriceFromHistory, imgUrl, historyBuyPrice, historyMrp) {
    
    // ১. ইনভেন্টরি থেকে প্রোডাক্ট খোঁজা (ইমেজ ও সঠিক দামের জন্য)
    let stockItem = null;
    if (window.stockInventory && window.stockInventory.length > 0) {
        const searchName = String(name).toLowerCase().trim();
        stockItem = window.stockInventory.find(item => String(item.name).toLowerCase().trim() === searchName);
        if (!stockItem) {
            stockItem = window.stockInventory.find(item => 
                searchName.includes(String(item.name).toLowerCase().trim()) || 
                String(item.name).toLowerCase().trim().includes(searchName)
            );
        }
    }

    // ২. দামগুলো হিসেব করা
    const buyPrice = parseFloat(historyBuyPrice) || (stockItem ? (parseFloat(stockItem.buyPrice) || 0) : 0);
    const mrp = parseFloat(historyMrp) || (stockItem ? (parseFloat(stockItem.mrp) || 0) : 0);
    const currentStock = stockItem ? (parseInt(stockItem.qty) || 0) : 0;
    const sPrice = parseFloat(sellPriceFromHistory) || (stockItem ? parseFloat(stockItem.sellPrice || 0) : 0);
    
    const profit = sPrice - buyPrice;
    
    // 🟢 ৩. ইমেজ লজিক (স্টকে থাকলে সেটা নেবে, না থাকলে ডিফল্ট)
    const finalImgUrl = (stockItem && stockItem.photo) ? stockItem.photo : (imgUrl || '');
    const itemId = stockItem ? stockItem.id : null;
    const safeName = name.replace(/'/g, "\\'");

    // ৪. ব্যাজ এবং কালার লজিক (বক্স ছাড়া, শুধু টেক্সট কালার - স্টকের মতো)
    let stockBadge = '';
    if (currentStock > 0) {
        const stockColor = currentStock <= 2 ? 'var(--danger)' : 'var(--success)';
        stockBadge = `<span style="color: ${stockColor}; font-weight: 800; font-size: 15px;">${currentStock} pcs</span>`;
    } else {
        stockBadge = `<span style="color: var(--danger); font-weight: 800; font-size: 15px;">0 pcs (Out of Stock)</span>`;
    }

    let profitBadge = '';
    if (profit >= 0) {
        profitBadge = `<span style="color: var(--success); font-weight: 800; font-size: 15px;">Profit: ₹${profit}</span>`;
    } else {
        profitBadge = `<span style="color: var(--danger); font-weight: 800; font-size: 15px;">Loss: ₹${Math.abs(profit)}</span>`;
    }

    let mrpHtml = (mrp > 0 && mrp > sPrice) 
        ? `<span style="color: var(--text-muted); text-decoration: line-through; font-size: 15px; font-weight: 700;">MRP: ₹${mrp}</span>` 
        : '';

    // ৫. পপআপের মেইন HTML ডিজাইন (স্টকের মতো এবং আপনার ছবির মতো)
    let detailsHtml = `
        <div style="text-align:left; padding: 5px; font-family: 'Poppins', sans-serif;">
            
            <!-- 🟢 Row 1: Image & Name -->
            <div style="display:flex; gap: 15px; margin-bottom: 25px; align-items:center;">
                <!-- 🟢 ইমেজ বক্সে ক্লিক করলে জুম হবে -->
                <div onclick="window.viewStockImage('${finalImgUrl}', '${safeName}')" style="width: 80px; height: 80px; background: var(--bg-input); border-radius: 10px; overflow: hidden; flex-shrink: 0; border: 1px solid var(--border-color); cursor:pointer;" title="Click to view full image">
                    ${finalImgUrl ? `<img src="${finalImgUrl}" style="width:100%; height:100%; object-fit:cover;">` : `<div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; color:var(--text-muted); font-size: 24px;"><i class="fas fa-image"></i></div>`}
                </div>
                <div style="font-size: 20px; font-weight: 900; color: var(--text-main); line-height: 1.2;">
                    ${name}
                </div>
            </div>
            
            <!-- 🟢 Row 2: Buy, MRP, Sell, Stock, Profit (Compact Fit like Stock) -->
            <div style="display:flex; flex-direction: column; gap: 10px; margin-bottom: 25px;">
                
                <div style="display:flex; flex-wrap:wrap; column-gap: 12px; row-gap: 6px; font-size: 16px; font-weight: bold; align-items: center;">
                    <span style="color: var(--info);">Buy: ₹${buyPrice}</span>
                    ${mrpHtml}
                    <span style="color: var(--text-main); font-weight: 900;">Sell: ₹${sPrice}</span>
                </div>
                
                <div style="display:flex; flex-wrap:wrap; column-gap: 12px; row-gap: 6px; font-size: 15px; font-weight: bold; align-items: center; margin-top: 5px;">
                    ${stockBadge}
                    <span style="color: var(--border-color); font-weight: normal;">|</span>
                    ${profitBadge}
                </div>

            </div>
            
            <!-- 🟢 Dashed Line Separator -->
            <div style="width: 100%; border-top: 1px dashed var(--border-color); margin-bottom: 20px;"></div>
            
            <!-- 🟢 Row 3: Action Buttons (Aligned to Center/Right like Stock) -->
            <div style="display:flex; justify-content:center; align-items:center;">
                <div style="display:flex; gap: 15px;">
                    ${itemId ? `
                    <button onclick="window.editStockItem('${itemId}'); Swal.close();" style="width: 45px; height: 45px; border:none; border-radius: 10px; background: #f59e0b; color: white; font-size: 18px; cursor: pointer; box-shadow: 0 4px 6px rgba(245,158,11,0.3); display: flex; align-items: center; justify-content: center;"><i class="fas fa-edit"></i></button>
                    <button onclick="window.deleteStockItem('${itemId}'); Swal.close();" style="width: 45px; height: 45px; border:none; border-radius: 10px; background: #ef4444; color: white; font-size: 18px; cursor: pointer; box-shadow: 0 4px 6px rgba(239,68,68,0.3); display: flex; align-items: center; justify-content: center;"><i class="fas fa-trash"></i></button>
                    ` : ''}
                    <button onclick="window.sendProductToPortal('${itemId}'); Swal.close();" style="width: 45px; height: 45px; border:none; border-radius: 10px; background: #8b5cf6; color: white; font-size: 18px; cursor: pointer; box-shadow: 0 4px 6px rgba(139,92,246,0.3); display: flex; align-items: center; justify-content: center;" title="Share to Portal"><i class="fas fa-paper-plane"></i></button>
                </div>
            </div>
        </div>
    `;

    Swal.fire({
        html: detailsHtml,
        showConfirmButton: false,
        showCloseButton: true,
        customClass: { popup: 'rounded-2xl' },
        width: '95%',
        padding: '25px 15px',
        background: 'var(--bg-card)'
    });
};

// 8. Update Slider Logic (For Top Horizontal Scroll)
// এটি অটোমেটিকভাবে `renderStudentPortal` ফাংশনকে ওভাররাইড করে স্লাইডারে প্রাইস আপডেট করবে
const originalRenderStudentPortal = window.renderStudentPortal;
if(typeof originalRenderStudentPortal !== 'undefined') {
    window.showStudentProducts(); // Just to load the helper methods
}
// =====================================================================
// 🟢 MAGIC FIX: DASHBOARD MONTHLY/YEARLY DUE & DEFAULTERS LIST ACCURACY
// =====================================================================

window.getDueMonthsList = function(studentId) { 
    const s = students.find(x => x.id === studentId); 
    if (!s) return []; 
    const dueMonths = []; 
    const now = new Date(); 
    let iterDate = new Date(s.joining_date);
    if(isNaN(iterDate.getTime())) return [];
    iterDate.setDate(1);
    while (iterDate <= now) { 
        const y = iterDate.getFullYear(); 
        const m = iterDate.getMonth() + 1; 
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`; 
        if (window.wasStudentActiveDuringMonth(s, monthStr) && fees[monthStr]?.[studentId]?.status !== 'paid') { 
            if (window.getCalculatedDueAmount(s, monthStr) > 0) {
                dueMonths.push(formatMonthYear(monthStr)); 
            }
        } 
        iterDate.setMonth(iterDate.getMonth() + 1); 
    } 
    return dueMonths; 
};

window.getOldestUnpaidMonth = function(studentId, selectedMonthStr) {
    const s = students.find(x => x.id === studentId);
    if (!s) return selectedMonthStr;
    let iterDate = new Date(s.joining_date);
    if(isNaN(iterDate.getTime())) return selectedMonthStr;
    iterDate.setDate(1); 
    const targetDate = new Date(selectedMonthStr + '-01');
    while (iterDate <= targetDate) {
        const y = iterDate.getFullYear();
        const m = iterDate.getMonth() + 1;
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`;
        if (window.wasStudentActiveDuringMonth(s, monthStr)) {
            if (fees[monthStr]?.[studentId]?.status !== 'paid' && window.getCalculatedDueAmount(s, monthStr) > 0) {
                return monthStr; 
            }
        }
        iterDate.setMonth(iterDate.getMonth() + 1);
    }
    return selectedMonthStr; 
};

// 🟢 ড্যাশবোর্ড রেন্ডার করার ফাইনাল ফাংশন
window.renderDashboard = function() { 
    // 🟢 Open Leaderboard Modal Function
    window.openLeaderboardModal = function() {
        document.getElementById('leaderboardModal').style.display = 'flex';
        window.renderPracticeLeaderboard(); // পপআপ খোলার সাথে সাথে লিস্ট লোড হবে
    };
    if (typeof window.renderDashboardInquiryAlert === 'function') {
        window.renderDashboardInquiryAlert();
    }
    if (typeof window.renderPracticeLeaderboard === 'function') {
        window.renderPracticeLeaderboard();
    }
    if (!document.getElementById('createExamBtn')) {
        const statsSummaryParent = document.getElementById('studentStatsSummary').parentElement;
        if(statsSummaryParent) {
            statsSummaryParent.insertAdjacentHTML('beforeend', '<button id="createExamBtn" onclick="window.openCreateOnlineExamModal()" style="width:100%; margin-top:10px; padding:12px; border-radius:10px; background:#10b981; color:white; font-weight:bold; border:none; cursor:pointer;"><i class="fas fa-edit"></i> Create Online Exam</button>');
        }
    }
    const activeStudents = students.filter(s => isStudentCurrentlyActive(s)); 
    const statsSummary = document.getElementById('studentStatsSummary');
    if(statsSummary) {
        statsSummary.innerHTML = `<div class="clickable-stat" onclick="showCategoryList('active')"><h4>Active</h4><p class="summary-collected">${activeStudents.length}</p></div><div class="clickable-stat" onclick="showCategoryList('inactive')"><h4>Inactive</h4><p class="summary-due">${students.length - activeStudents.length}</p></div><div><h4>Total</h4><p class="summary-total" style="color:var(--text-main);">${students.length}</p></div>`; 
    }

    // 🟢 Add Exam Rankings Button to Dashboard
    if (!document.getElementById('examRankBtn')) {
        const statsSummaryDiv = document.getElementById('studentStatsSummary');
        if(statsSummaryDiv && statsSummaryDiv.parentElement) {
            statsSummaryDiv.parentElement.insertAdjacentHTML('beforeend', '<button id="examRankBtn" onclick="window.openExamRankingModal()" style="width:100%; margin-top:15px; padding:12px; border-radius:10px; background:linear-gradient(135deg, #8b5cf6, #6366f1); color:white; font-weight:bold; border:none; box-shadow:0 4px 6px rgba(139,92,246,0.3); cursor:pointer;"><i class="fas fa-trophy"></i> View Exam Rankings & Publish</button>');
        }
    }
    
    const birthdayBox = document.getElementById('birthdayAlertBox'); 
    const birthdayList = document.getElementById('birthdayList'); 
    const currentYearForCheck = new Date().getFullYear();
    const birthdayStudents = activeStudents.filter(s => 
        checkBirthday(s.dob) && 
        !dismissedBirthdays.includes(`${s.id}_${currentYearForCheck}`)
    ); 
    if (birthdayBox && birthdayList) {
        if (birthdayStudents.length > 0) { 
            birthdayList.innerHTML = ''; 
            birthdayStudents.forEach(s => { 
                birthdayList.innerHTML += `<div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-input); padding:10px; border-radius:8px; margin-bottom:5px; border:1px solid #ffe4e6; color:var(--text-main);"><div style="display:flex; align-items:center;"><img src="${s.photo || 'https://via.placeholder.com/40?text=S'}" style="width:40px; height:40px; border-radius:50%; margin-right:10px; object-fit:cover; border: 2px solid #000 !important;"><div><strong>${s.name}</strong><br><span style="font-size:11px; color:var(--text-muted);">${s.class || 'Student'}</span></div></div><div style="display:flex; gap:5px;"><button class="btn-whatsapp btn-like" onclick="sendBirthdayWish('wa', ${s.id})"><i class="fab fa-whatsapp"></i></button><button class="btn-sms btn-like" onclick="sendBirthdayWish('sms', ${s.id})"><i class="fas fa-sms"></i></button><button class="btn-success btn-like" onclick="dismissBirthday(${s.id})" title="Dismiss"><i class="fas fa-check"></i></button></div></div>`; 
            }); 
            birthdayBox.style.display = 'block'; 
        } else { 
            birthdayBox.style.display = 'none'; 
        }
    }

    // =========================================================
    // 🟢 14 Days Absent Alert Logic (Present OR Note Check - 100% Fixed)
    // =========================================================
    let absentBox = document.getElementById('longAbsentAlertBox');
    if (!absentBox) {
        absentBox = document.createElement('div');
        absentBox.id = 'longAbsentAlertBox';
        const birthdayBox = document.getElementById('birthdayAlertBox');
        if (birthdayBox && birthdayBox.parentNode) {
            birthdayBox.parentNode.insertBefore(absentBox, birthdayBox.nextSibling);
        }
    }
    
    const todayForAbs = new Date();
    todayForAbs.setHours(0,0,0,0);
    let longAbsentees = [];

    activeStudents.forEach(s => {
        let lastActivityTime = 0; 
        
        // 🟢 চেক করা হচ্ছে: Present আছে কিনা অথবা Note দেওয়া হয়েছে কিনা
        for(const date in attendance) {
            const entry = attendance[date][s.id];
            
            if (entry !== undefined && entry !== null) {
                let isPresent = false;
                let hasNote = false;
                
                // যদি ডেটা নতুন Object ফরম্যাটে থাকে
                if (typeof entry === 'object') {
                    if (entry.status === 'present') isPresent = true;
                    if (entry.note && entry.note.trim() !== '') hasNote = true;
                } 
                // যদি ডেটা পুরনো String ফরম্যাটে থাকে
                else if (typeof entry === 'string') {
                    if (entry === 'present') isPresent = true;
                }

                // 🟢 Present অথবা Note যেকোনো একটা থাকলেই টাইম আপডেট হবে
                if (isPresent || hasNote) {
                    const dTime = new Date(date).getTime();
                    if (dTime > lastActivityTime) {
                        lastActivityTime = dTime;
                    }
                }
            }
        }
        
        let daysInactive = 0;
        if (lastActivityTime > 0) {
            daysInactive = Math.floor((todayForAbs.getTime() - lastActivityTime) / (1000 * 3600 * 24));
        } else {
            // যদি কখনো প্রেজেন্ট না থাকে বা নোট না পায়, তাহলে জয়েনিং ডেট থেকে হিসেব হবে
            const joinTime = new Date(s.joining_date).getTime();
            daysInactive = Math.floor((todayForAbs.getTime() - joinTime) / (1000 * 3600 * 24));
        }

        let recentlyContacted = false;
        if (s.last_absent_contacted) {
            const contactTime = new Date(s.last_absent_contacted).getTime();
            const daysSinceContact = Math.floor((todayForAbs.getTime() - contactTime) / (1000 * 3600 * 24));
            if (daysSinceContact < 14) recentlyContacted = true; 
        }

        // ১৪ দিন পার হলে লিস্টে যোগ হবে
        if (daysInactive >= 14 && !recentlyContacted) {
            longAbsentees.push({ student: s, days: daysInactive });
        }
    });

    if (longAbsentees.length > 0) {
        longAbsentees.sort((a,b) => b.days - a.days); 
        
        let absentHtml = `
        <div style="background: var(--bg-card); padding: 15px; border-radius: 12px; margin-top: 15px; border: 1px dashed var(--danger); box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
            <h4 style="margin: 0 0 10px 0; color: var(--danger); font-size: 14px; display: flex; align-items: center; gap: 6px;">
                <i class="fas fa-user-clock fa-shake"></i> 14+ Days Inactive Alert
            </h4>
            <div class="scroller-box" style="display: flex; flex-direction: column; gap: 8px; max-height: 220px; overflow-y: auto; padding-right: 5px;">
        `;

        longAbsentees.forEach(item => {
            const st = item.student;
            const photoSrc = st.photo || 'https://via.placeholder.com/40?text=S';
            absentHtml += `
                <div style="display:flex; align-items:center; justify-content:space-between; background: var(--bg-input); padding:10px; border-radius:8px; border-left: 4px solid var(--danger); border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color);">
                    <div style="display:flex; align-items:center; gap: 10px; cursor: pointer; flex: 1;" onclick="showStudentDetails(${st.id})">
                        <img src="${photoSrc}" style="width:35px; height:35px; border-radius:50%; object-fit:cover; border: 1px solid var(--border-color);">
                        <div style="line-height: 1.2;">
                            <strong style="color: var(--text-main); font-size:13px;">${st.name}</strong><br>
                            <span style="font-size:10.5px; color: var(--danger); font-weight:700;">No Activity for ${item.days} days</span>
                        </div>
                    </div>
                    
                    <div style="display:flex; gap: 5px; align-items:center;">
                        <button onclick="window.callStudent(${st.id})" style="background: var(--info); color:white; border:none; padding:8px 10px; border-radius:6px; font-size:13px; cursor:pointer; display:flex; align-items:center; justify-content:center;" title="Call">
                            <i class="fas fa-phone-alt"></i>
                        </button>
                        <button onclick="window.sendAbsentAlertMsg('wa', ${st.id}, ${item.days})" style="background:#25D366; color:white; border:none; padding:8px 10px; border-radius:6px; font-size:14px; cursor:pointer;" title="WhatsApp">
                            <i class="fab fa-whatsapp"></i>
                        </button>
                        <button onclick="window.sendAbsentAlertMsg('sms', ${st.id}, ${item.days})" style="background: var(--warning); color:white; border:none; padding:8px 10px; border-radius:6px; font-size:13px; cursor:pointer;" title="SMS">
                            <i class="fas fa-sms"></i>
                        </button>
                        <button onclick="window.markAbsentContacted(${st.id})" style="background: var(--success); color:white; border:none; padding:8px 10px; border-radius:6px; font-size:13px; cursor:pointer; margin-left:2px;" title="Mark Complete">
                            <i class="fas fa-check-circle"></i>
                        </button>
                    </div>
                </div>
            `;
        });

        absentHtml += `</div></div>`;
        absentBox.innerHTML = absentHtml;
        absentBox.style.display = 'block';
    } else {
        if(absentBox) absentBox.style.display = 'none';
    }

    // 🟢 Today's Practice Logs Logic
    const pracBox = document.getElementById('todaysPracticeBox');
    const pracList = document.getElementById('todaysPracticeList');
    const pracCountEl = document.getElementById('todaysPracticeCount');
    const todayDateStr = new Date().toLocaleDateString('en-IN');
    let todaysLogs = [];

    students.forEach(s => {
        if(s.practice_log && s.practice_log.length > 0) {
            s.practice_log.forEach(log => {
                if(log.date === todayDateStr) {
                    todaysLogs.push({
                        studentId: s.id,
                        studentName: s.name,
                        studentPhoto: s.photo,
                        topic: log.topic,
                        minutes: log.minutes,
                        time: log.time
                    });
                }
            });
        }
    });

    todaysLogs.sort((a, b) => {
        const parseTime = (t) => {
            if (!t) return 0;
            const match = t.match(/(\d+):(\d+)\s*(AM|PM)/i);
            if (!match) return 0;
            let h = parseInt(match[1]);
            let m = parseInt(match[2]);
            let ampm = match[3].toUpperCase();
            if (h === 12) h = 0;
            if (ampm === 'PM') h += 12;
            return h * 60 + m;
        };
        return parseTime(b.time) - parseTime(a.time); 
    });

    const uniquePracticingStudents = [...new Set(todaysLogs.map(item => item.studentId))];

    if (pracBox && pracList) {
        if(todaysLogs.length > 0) {
            if(pracCountEl) {
                pracCountEl.innerHTML = `( ${uniquePracticingStudents.length} )`;
            }

            pracList.innerHTML = '';
            todaysLogs.forEach(log => {
                const photoSrc = log.studentPhoto ? log.studentPhoto : 'https://via.placeholder.com/40?text=S';
                pracList.innerHTML += `
                <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-card); padding:6px 10px; border-radius:8px; margin-bottom:6px; border:1px solid var(--border-color); border-left: 4px solid var(--primary); box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <img src="${photoSrc}" style="width:30px; height:30px; border-radius:50%; object-fit:cover; border:1px solid #cbd5e1; cursor:pointer;" onclick="showStudentDetails(${log.studentId})">
                        <div>
                            <div style="font-weight:800; font-size:13px; color:var(--primary); cursor:pointer; line-height: 1.1;" onclick="showStudentDetails(${log.studentId})">${log.studentName}</div>
                            <div style="font-size:10px; color:var(--text-muted); margin-top: 3px;">
                                <i class="fas fa-book" style="color:var(--primary);"></i> ${log.topic} &nbsp; 
                                <i class="far fa-clock" style="color:var(--primary);"></i> ${log.time}
                            </div>
                        </div>
                    </div>
                    <div style="background:var(--primary); color:white; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:bold; white-space: nowrap;">
                        ${log.minutes} mins
                    </div>
                </div>
                `;
            });
            pracBox.style.display = 'block';
        } else {
            pracBox.style.display = 'none';
        }
    }

    // 🟢 Class Strength Logic
    const classCounts = activeStudents.reduce((acc, student) => { 
        const className = student.class ? student.class.trim() : 'Unassigned'; 
        acc[className] = (acc[className] || 0) + 1; 
        return acc; 
    }, {}); 
    const classListEl = document.getElementById('classStrengthList'); 
    if (classListEl) {
        classListEl.innerHTML = ''; 
        Object.entries(classCounts).sort().forEach(([className, count]) => { 
            classListEl.innerHTML += `<li onclick="showClassStudents('${className}')" style="cursor:pointer; color:var(--text-main);"><strong>${className}:</strong> <span>${count} students</span></li>`; 
        }); 
    }
    
    let monthlyCollected = 0, monthlyDueAmount = 0, yearlyCollected = 0, yearlyDueAmount = 0; 
    let monthlyPaidCount = 0, monthlyDueCount = 0; 
    const currentYear = new Date().getFullYear(), currentMonthStr = `${currentYear}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}`; 
    
    // 🟢 ড্যাশবোর্ড রিমাইন্ডার লজিক (The Final Fix)
    const rBox = document.getElementById('dashboardRemindersBox'); 
    const rList = document.getElementById('dashboardReminderList'); 

    if (rBox && rList) {
        rList.innerHTML = ''; // Box Clear

        const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]; 
        const todayName = days[new Date().getDay()]; 
        const todayStr = new Date().toISOString().split('T')[0];

        const todaysReminders = reminders.filter(r => {
            if (!r.date && (!r.day || r.day === 'General')) return false; 

            if (r.date && r.day && r.day !== 'General') {
                return r.date === todayStr && r.day === todayName; 
            }
            
            if (r.date && (!r.day || r.day === 'General')) {
                return r.date === todayStr; 
            }
            
            if (!r.date && r.day && r.day !== 'General') {
                return r.day === todayName; 
            }
            
            return false;
        });

        if(todaysReminders.length > 0) { 
            rBox.style.display = 'block'; 
            rBox.style.background = 'transparent'; 
            rBox.style.boxShadow = 'none';
            rBox.style.border = 'none';
            rBox.style.padding = '0';
            
            todaysReminders.forEach(r => { 
                let contactHtml = '';
                let studentNameHtml = '';
                
                if (r.studentId) {
                    const student = students.find(s => String(s.id) === String(r.studentId));
                    if (student) {
                        const photoSrc = student.photo ? student.photo : 'https://via.placeholder.com/40?text=S';
                        studentNameHtml = `<div style="font-size: 15px; color: #0ea5e9; font-weight: 800; margin-top: 10px; display:flex; align-items:center; gap:8px;">
                            <img src="${photoSrc}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover; border: 1px solid #cbd5e1;"> 
                            ${student.name}
                        </div>`;
                        
                        let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
                        
                        contactHtml = `
                        <div style="width: 100%; border-top: 1px dashed var(--border-color); margin-top: 15px; margin-bottom: 15px;"></div>
                        <div style="display:flex; gap:10px; justify-content:center;">
                            <button onclick="window.callStudent(${student.id})" style="flex:1; background:#10b981; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3);"><i class="fas fa-phone-alt" style="font-size:22px;"></i></button>
                            <button onclick="window.sendReminderSpecificMsg('wa', ${student.id}, '${r.id}')" style="flex:1; background:#22c55e; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3);"><i class="fab fa-whatsapp" style="font-size:26px;"></i></button>
                            <button onclick="window.sendReminderSpecificMsg('sms', ${student.id}, '${r.id}')" style="flex:1; background:#0ea5e9; color:#fff; border-radius:12px; padding: 10px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 6px rgba(0,0,0,0.3);"><i class="fas fa-sms" style="font-size:22px;"></i></button>
                        </div>`;
                    }
                }

                let dtHtml = "";
                let dateDisplay = r.date ? `${new Date(r.date).toLocaleDateString('en-IN', {day:'2-digit', month:'2-digit', year:'numeric'})}` : '';
                let timeDisplay = r.time ? window.formatTime12H(r.time) : '';
                let dayDisplay = r.day && r.day !== 'General' ? r.day : '';

                if (dateDisplay || timeDisplay || dayDisplay) {
                    dtHtml = `<div style="font-size:12.5px; color:var(--text-muted); margin-top:6px; display:flex; align-items:center; gap:8px; font-weight:600; flex-wrap: wrap;">`;
                    if(dayDisplay) dtHtml += `<span style="display:flex; align-items:center; gap:4px;"><i class="far fa-calendar-check" style="color:#a855f7;"></i> ${dayDisplay}</span>`;
                    if(dayDisplay && dateDisplay) dtHtml += `<span style="color:var(--border-color);">|</span>`;
                    if(dateDisplay) dtHtml += `<span style="display:flex; align-items:center; gap:4px;"><i class="far fa-calendar-alt" style="color:#ef4444;"></i> ${dateDisplay}</span>`;
                    if((dayDisplay || dateDisplay) && timeDisplay) dtHtml += `<span style="color:var(--border-color);">|</span>`;
                    if(timeDisplay) dtHtml += `<span style="display:flex; align-items:center; gap:4px;"><i class="far fa-clock" style="color:#f59e0b;"></i> ${timeDisplay}</span>`;
                    dtHtml += `</div>`;
                }

                const cardHtml = `
                    <div style="position:relative; display: flex; flex-direction: column; background: var(--bg-card); border: 3px solid #f97316; padding: 18px; border-radius: 16px; margin-bottom: 15px; box-shadow: 0 4px 10px rgba(0,0,0,0.05);" id="dashboard-reminder-${r.id}">
                        <button style="position:absolute; top:18px; right:18px; padding:10px 12px; border-radius: 10px; border: none; background: var(--danger); color: white; cursor: pointer; box-shadow:0 4px 6px rgba(0,0,0,0.1); font-size:16px; transition: 0.2s;" onclick="window.markReminderDone('${r.id}')">
                            <i class="fas fa-check"></i>
                        </button>
                        <div style="padding-right: 50px;">
                            <div style="font-weight:900; font-size: 20px; color: var(--text-main); line-height: 1.3;">${r.text}</div>
                            ${dtHtml}
                            ${studentNameHtml}
                        </div> 
                        ${contactHtml}
                    </div>
                `;
                rList.insertAdjacentHTML('beforeend', cardHtml);
            });
        } else { 
            rBox.style.display = 'none'; 
        }
    }
    
    // 🟢 Financials Logic (Deactivated স্টুডেন্টদের Due ড্যাশবোর্ডে দেখাবে না)
    students.forEach(student => { 
        const isCurrentlyActive = window.isStudentCurrentlyActive(student);
        for (let i = 0; i < 12; i++) { 
            const monthStr = `${currentYear}-${(i + 1).toString().padStart(2, '0')}`; 
            if (window.wasStudentActiveDuringMonth(student, monthStr)) { 
                if (fees[monthStr]?.[student.id]?.status === 'paid') { 
                    if (monthStr === currentMonthStr) {
                        monthlyCollected += fees[monthStr][student.id].amount; 
                        monthlyPaidCount++; 
                    }
                    yearlyCollected += fees[monthStr][student.id].amount; 
                } else if (isCurrentlyActive) { 
                    // 🟢 শুধুমাত্র বর্তমানে Active স্টুডেন্টদেরই Due কাউন্ট হবে
                    const dueAmt = window.getCalculatedDueAmount(student, monthStr);
                    if (dueAmt > 0) {
                        if (monthStr === currentMonthStr) {
                            monthlyDueAmount += dueAmt; 
                            monthlyDueCount++; 
                        }
                        yearlyDueAmount += dueAmt; 
                    }
                } 
            } 
        } 
    });

    const yearlySum = document.getElementById('dashboardYearlySummary');
    if (yearlySum) {
        yearlySum.innerHTML = `<div onclick="showYearlyBreakdown('collected', '${currentYear}')" style="cursor:pointer;"><h4>Yearly Collected</h4><p class="summary-collected">₹${yearlyCollected}</p></div><div onclick="showYearlyBreakdown('due', '${currentYear}', true)" style="cursor:pointer;"><h4>Yearly Due (Active)</h4><p class="summary-due">₹${yearlyDueAmount}</p></div>`; 
    }
    
    const finOverview = document.getElementById('financeOverviewNumbers');
    if (finOverview) {
        finOverview.innerHTML = `
            <div onclick="showFeeBreakdown('collected', '${currentMonthStr}')">
                <h4 style="line-height: 1.4; margin-bottom: 8px;">Collected <br><span style="font-size: 10px; text-transform: none; font-weight: 500; color: var(--secondary);">(${monthlyPaidCount} Students)</span></h4>
                <p class="summary-collected">₹${monthlyCollected}</p>
            </div>
            <div onclick="showFeeBreakdown('due', '${currentMonthStr}', true)">
                <h4 style="line-height: 1.4; margin-bottom: 8px;">Due <br><span style="font-size: 10px; text-transform: none; font-weight: 500; color: var(--secondary);">(${monthlyDueCount} Students)</span></h4>
                <p class="summary-due">₹${monthlyDueAmount}</p>
            </div>`;
    }

    const dueTableBody = document.querySelector('#dueFeeTable tbody'); 
    const dueMessageEl = document.getElementById('dueFeeMessage'); 
    if(dueTableBody && dueMessageEl) {
        dueTableBody.innerHTML = ''; 
        
        const defaulters = students.filter(s => isStudentCurrentlyActive(s)).map(s => { return { student: s, months: getDueMonthsList(s.id) }; }).filter(item => item.months.length > 0); 
        
        if (defaulters.length === 0) { 
            dueMessageEl.textContent = "No pending dues."; 
        } else { 
            dueMessageEl.textContent = `(${defaulters.length}) students have pending dues.`; 
            defaulters.sort((a, b) => b.months.length - a.months.length);
            defaulters.forEach(item => { 
                const monthsStr = item.months.join(", "); 
                const studentHtml = getStudentHtml(item.student); 
                const dueDisplay = `<div style="margin-top:5px; font-size:11px; color:#dc2626; font-weight:600; line-height:1.4;">Due: ${monthsStr}</div>`; 
                
                const oldestDueMonthRaw = getOldestUnpaidMonth(item.student.id, currentMonthStr); 
                
                const payBtn = `<button class="btn-success btn-like" onclick="openFeeModal(${item.student.id}, '${oldestDueMonthRaw}')" style="padding: 4px 8px; font-size: 11px; margin: 2px;"><i class="fas fa-rupee-sign"></i> Pay</button>`;
                
                const contactBtns = getContactButtons(item.student.id, oldestDueMonthRaw); 
                
                dueTableBody.innerHTML += `<tr>
                    <td>${studentHtml}${dueDisplay}</td>
                    <td class="action-buttons">
                        ${payBtn} 
                        ${contactBtns}
                    </td>
                </tr>`; 
            }); 
        }
    }
    
    const chartCanvas = document.getElementById('financeChart');
    if (chartCanvas) {
        const ctx = chartCanvas.getContext('2d'); 
        if (financeChartInstance) financeChartInstance.destroy(); 
        financeChartInstance = new Chart(ctx, { type: 'doughnut', data: { labels: ['Collected', 'Due'], datasets: [{ data: [monthlyCollected, monthlyDueAmount], backgroundColor: ['#28a745', '#dc3545'], hoverOffset: 4 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: getComputedStyle(document.body).getPropertyValue('--text-main') } }, title: { display: true, text: `Summary for ${formatMonthYear(currentMonthStr)}`, color: getComputedStyle(document.body).getPropertyValue('--text-main') } } } });
    }
};
// ==========================================
// DETAILED STUDENT REPORT LOGIC (PERFECT PROFILE OPEN FIX)
// ==========================================

window.toggleReportStudentDropdown = function() {
    const dropdown = document.getElementById('reportStudentDropdown');
    dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
};

window.filterReportStudentList = function() {
    const query = document.getElementById('reportStudentSearch').value.toLowerCase();
    const items = document.querySelectorAll('.report-student-item');
    items.forEach(item => {
        const name = item.getAttribute('data-name').toLowerCase();
        item.style.display = name.includes(query) ? 'flex' : 'none';
    });
};

window.selectReportStudent = function(id, name, photoUrl) {
    document.getElementById('detailedReportStudentId').value = id;
    document.getElementById('reportSelectedName').innerText = name;
    
    const photoEl = document.getElementById('reportSelectedPhoto');
    if(id === 'all') { photoEl.style.display = 'none'; } 
    else { photoEl.src = photoUrl; photoEl.style.display = 'block'; }
    
    document.getElementById('reportStudentDropdown').style.display = 'none';
};

window.goBackToAllStudentsList = function() {
    document.getElementById('detailedReportStudentId').value = 'all';
    document.getElementById('reportSelectedName').innerText = '🌟 All Students (Detailed List)';
    document.getElementById('reportSelectedPhoto').style.display = 'none';
    window.generateDetailedStudentReport();
};

window.jumpToIndividualReport = function(studentId, studentName, photoUrl) {
    document.getElementById('detailedReportStudentId').value = studentId;
    document.getElementById('reportSelectedName').innerText = studentName;
    const photoEl = document.getElementById('reportSelectedPhoto');
    if(photoUrl) { photoEl.src = photoUrl; photoEl.style.display = 'block'; } 
    else { photoEl.style.display = 'none'; }
    window.generateDetailedStudentReport();
};

// 🟢 PERFECT FIX: স্টুডেন্টের আইডি Number-এ কনভার্ট করে প্রোফাইল খোলা হচ্ছে
window.openStudentProfileFromReport = function(studentId) {
    const numericId = parseInt(studentId); // স্ট্রিং থেকে নাম্বারে কনভার্ট করা হলো
    
    // ১. আপনার মেইন প্রোফাইল পেজ খোলার কোর ফাংশন কল করা হলো
    if (typeof showStudentDetails === 'function') {
        showStudentDetails(numericId);
    } else if (typeof window.showStudentDetails === 'function') {
        window.showStudentDetails(numericId);
    } else if (typeof window.viewStudent === 'function') {
        window.viewStudent(numericId);
    } else if (typeof viewStudent === 'function') {
        viewStudent(numericId);
    }

    // ২. প্রোফাইল পপ-আপটিকে রিপোর্টের ওপরে তুলে আনার জন্য z-index ৪০০০ এ সেট করা হলো
    setTimeout(() => {
        const profileModal = document.getElementById('studentDetailsModal');
        if (profileModal) {
            profileModal.style.zIndex = "4000"; 
            profileModal.style.display = "flex";
        }
        
        // সেফটি চেক
        const allModals = document.querySelectorAll('.modal');
        allModals.forEach(m => {
            if (m.id !== 'studentReportModal' && (m.style.display === 'block' || m.style.display === 'flex')) {
                m.style.zIndex = "4000";
            }
        });
    }, 50);
};

window.generateDetailedStudentReport = function() {
    const studentId = document.getElementById('detailedReportStudentId').value;
    const selectedYear = String(document.getElementById('detailedReportYear').value);
    const selectedMonth = document.getElementById('detailedReportMonth').value;
    const outputDiv = document.getElementById('detailedReportOutput');
    
    // রিপোর্ট পপ-আপ নিজে ৩০০০ জেন-ইন্ডেক্সে থাকবে
    const reportModal = document.getElementById('studentReportModal');
    if (reportModal) reportModal.style.zIndex = "3000"; 

    outputDiv.style.display = 'block';
    outputDiv.innerHTML = `<div style="text-align:center; padding: 30px;"><i class="fas fa-spinner fa-spin fa-2x" style="color: var(--primary);"></i><br><br>Fetching Data...</div>`;

    const now = new Date();
    let weekStart = new Date();
    weekStart.setDate(now.getDate() - 7);

    const isWithinRange = (dateString) => {
        if(!dateString) return false;
        let parts = String(dateString).split(/[-/]/);
        if(parts.length !== 3) return false;
        
        let year = parts[0].length === 4 ? parts[0] : parts[2];
        let month = String(parts[1]).padStart(2, '0');
        let day = parts[0].length === 4 ? parts[2] : parts[0];
        
        if (selectedMonth === 'this_week') {
            let d = new Date(year, Number(month) - 1, day);
            return d >= weekStart && d <= now;
        }
        if (selectedMonth === 'all') return year === selectedYear;
        return year === selectedYear && month === selectedMonth;
    };

    const formatPracticeTime = (totalMins) => {
        if (!totalMins || totalMins === 0) return "0m";
        let h = Math.floor(totalMins / 60);
        let m = totalMins % 60;
        if (h > 0 && m > 0) return `${h}h ${m}m`;
        if (h > 0) return `${h}h`;
        return `${m}m`;
    };

    let allMyStudentsRaw = [];
    if (typeof students !== 'undefined' && Array.isArray(students)) allMyStudentsRaw = students;
    else if (typeof activeStudents !== 'undefined' && Array.isArray(activeStudents)) {
        allMyStudentsRaw = activeStudents;
        if (typeof inactiveStudents !== 'undefined') allMyStudentsRaw = allMyStudentsRaw.concat(inactiveStudents);
    }

    // 🟢 সিলেক্ট করা সময় (Month / Year / This Week)-এর শুরু ও শেষ তারিখ বের করা হচ্ছে
    const formatYMD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let periodStartStr = '', periodEndStr = '';

    if (selectedMonth === 'this_week') {
        periodStartStr = formatYMD(weekStart);
        periodEndStr = formatYMD(now);
    } else if (selectedMonth === 'all') {
        periodStartStr = `${selectedYear}-01-01`;
        periodEndStr = `${selectedYear}-12-31`;
    } else {
        const lastDay = new Date(Number(selectedYear), Number(selectedMonth), 0).getDate();
        periodStartStr = `${selectedYear}-${selectedMonth}-01`;
        periodEndStr = `${selectedYear}-${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
    }

    const periodStartTime = new Date(periodStartStr).getTime();
    const periodEndTime = new Date(periodEndStr).getTime();

    // 🟢 শুধুমাত্র যারা ওই সময়ের মধ্যে Admission নিয়েছিল এবং Active ছিল তাদেরই রাখা হচ্ছে
    let allMyStudents = allMyStudentsRaw.filter(s => {
        // ১. Admission Date চেক: সিলেক্ট করা সময় শেষ হওয়ার পর অ্যাডমিশন নিলে বাদ যাবে
        if (s.joining_date) {
            const joinTime = new Date(s.joining_date).getTime();
            if (!isNaN(joinTime) && joinTime > periodEndTime) {
                return false;
            }
        }

        // ২. ওই মাসে/সময়ে স্টুডেন্ট Active ছিল কি না চেক করা হচ্ছে
        const activeAtStart = window.isStudentCurrentlyActive(s, periodStartStr);
        const activeAtEnd = window.isStudentCurrentlyActive(s, periodEndStr);
        const becameActiveDuring = (s.status?.history || []).some(h => {
            const hTime = new Date(h.date).getTime();
            return h.status === 'Active' && hTime >= periodStartTime && hTime <= periodEndTime;
        });

        return activeAtStart || activeAtEnd || becameActiveDuring;
    });

    setTimeout(() => {
        try {
            if (studentId === 'all') {
                // ==========================================
                // ALL STUDENTS SUMMARY VIEW
                // ==========================================
                let monthText = selectedMonth === 'all' ? 'Full Year' : (selectedMonth === 'this_week' ? 'This Week' : selectedMonth);
                let periodText = selectedMonth === 'this_week' ? 'Last 7 Days' : `${monthText}-${selectedYear}`;
                
                let allHtml = `<div style="text-align: center; margin-bottom: 15px; background: var(--bg-card); padding: 15px; border-radius: 12px; border: 1px solid var(--primary);">
                    <h3 style="margin: 0; color: var(--primary); font-size: 18px;"><i class="fas fa-users"></i> All Students Report</h3>
                    <p style="margin: 5px 0 0 0; color: var(--text-main); font-size: 12px; font-weight: 600;">Time Period: ${periodText}</p>
                    <p style="margin: 5px 0 0 0; font-size: 10px; color: var(--text-muted);"><i class="fas fa-info-circle"></i> Click student name to open full profile.</p>
                    
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--border-color);">
                        <div onclick="window.showReportCategoryStudents('total')" style="cursor: pointer; background: var(--bg-input); padding: 8px 4px; border-radius: 8px; border: 1px solid var(--border-color);">
                            <div style="font-size: 10px; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">Total</div>
                            <div style="font-size: 16px; font-weight: 900; color: var(--primary); margin-top: 2px;">__TOTAL_ST__</div>
                        </div>
                        <div onclick="window.showReportCategoryStudents('present')" style="cursor: pointer; background: rgba(16, 185, 129, 0.1); padding: 8px 4px; border-radius: 8px; border: 1px solid rgba(16, 185, 129, 0.3);">
                            <div style="font-size: 10px; color: var(--success); font-weight: 700; text-transform: uppercase;">Present</div>
                            <div style="font-size: 16px; font-weight: 900; color: var(--success); margin-top: 2px;">__PRESENT_ST__</div>
                        </div>
                        <div onclick="window.showReportCategoryStudents('absent')" style="cursor: pointer; background: rgba(239, 68, 68, 0.1); padding: 8px 4px; border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.3);">
                            <div style="font-size: 10px; color: var(--danger); font-weight: 700; text-transform: uppercase;">Absent</div>
                            <div style="font-size: 16px; font-weight: 900; color: var(--danger); margin-top: 2px;">__ABSENT_ST__</div>
                        </div>
                    </div>
                </div>`;

                let studentFoundCount = 0;
                let totalPresentStudents = 0;
                let totalAbsentStudents = 0;
                window.currentReportStudentLists = { total: [], present: [], absent: [], period: periodText };

                allMyStudents.forEach(student => {
                    if (!student || !student.id) return; 
                    
                    let pCount = 0, aCount = 0, feesTotalAmount = 0, pracMins = 0, notesCount = 0;
                    let attendanceHTML = "", feeHTML = "", practiceHTML = "", notesHTML = "";
                    
                    if(typeof attendance !== 'undefined' && attendance) {
                        for (const date of Object.keys(attendance).sort().reverse()) {
                            if (isWithinRange(date)) {
                                const entry = attendance[date][student.id];
                                if (entry) {
                                    const status = typeof entry === 'object' ? entry.status : entry;
                                    const note = typeof entry === 'object' && entry.note ? entry.note : '';
                                    if (status === 'present') { pCount++; attendanceHTML += `<li style="margin-bottom: 5px; border-bottom: 1px dashed var(--border-color); padding-bottom: 5px;"><span style="color: var(--success); font-weight: bold;">Present</span> on ${date}</li>`; }
                                    if (status === 'absent') { aCount++; attendanceHTML += `<li style="margin-bottom: 5px; border-bottom: 1px dashed var(--border-color); padding-bottom: 5px;"><span style="color: var(--danger); font-weight: bold;">Absent</span> on ${date}</li>`; }
                                    if (note) { notesCount++; notesHTML += `<li style="margin-bottom: 5px; border-bottom: 1px dashed var(--border-color); padding-bottom: 5px;"><b>${date}:</b> ${note}</li>`; }
                                }
                            }
                        }
                    }

                    if(typeof fees !== 'undefined' && fees) {
                        for (const month of Object.keys(fees).sort().reverse()) {
                            const rec = fees[month][student.id];
                            if (rec && rec.status === 'paid' && isWithinRange(rec.date)) {
                                feesTotalAmount += Number(rec.amount || 0);
                                feeHTML += `<li style="margin-bottom: 5px; border-bottom: 1px dashed var(--border-color); padding-bottom: 5px;">Paid <b style="color:var(--success);">₹${rec.amount}</b> on ${rec.date} <span style="font-size:10px;">(${month})</span></li>`;
                            }
                        }
                    }

                    if(student.practice_log && Array.isArray(student.practice_log)) {
                        [...student.practice_log].sort((a,b) => { const pD = d => { const p = d.split('/'); return p.length===3 ? new Date(p[2], p[1]-1, p[0]) : new Date(d); }; return pD(b.date) - pD(a.date); }).forEach(log => {
                            if(isWithinRange(log.date)) {
                                pracMins += Number(log.minutes||0); 
                                practiceHTML += `<li style="margin-bottom: 5px; border-bottom: 1px dashed var(--border-color); padding-bottom: 5px;"><b>${log.date}:</b> ${log.topic || 'Practice'} <span style="color:var(--primary); font-weight:bold;">(${formatPracticeTime(log.minutes)})</span></li>`; 
                            }
                        });
                    }

                    let dueAmt = 0;
let iterDate = new Date(student.joining_date);
if(!isNaN(iterDate.getTime())) {
    iterDate.setDate(1);
    const now = new Date();
    while (iterDate <= now) {
        const y = iterDate.getFullYear();
        const m = iterDate.getMonth() + 1;
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`;
        
        // স্টুডেন্ট ওই মাসে অ্যাক্টিভ থাকলে এবং ফিস 'paid' না থাকলে ডিউ কাউন্ট হবে
        if (window.wasStudentActiveDuringMonth(student, monthStr) && fees[monthStr]?.[student.id]?.status !== 'paid') {
            dueAmt += window.getCalculatedDueAmount(student, monthStr);
        }
        iterDate.setMonth(iterDate.getMonth() + 1);
    }
}
                    if (dueAmt > 0) {
                        feeHTML += `<li style="margin-top: 8px; font-weight: bold; color: #ef4444; background: #fee2e2; padding: 6px; border-radius: 6px; text-align: center;">⚠️ Pending Due: ₹${dueAmt}</li>`;
                    }

                    studentFoundCount++;
                    window.currentReportStudentLists.total.push(student);
                    if (pCount > 0 || notesCount > 0) {
                        totalPresentStudents++;
                        window.currentReportStudentLists.present.push(student);
                    } else {
                        totalAbsentStudents++;
                        window.currentReportStudentLists.absent.push(student);
                    }

                    const safeName = student.name || "Unknown";
                    const safeNameForJS = safeName.replace(/'/g, "\\'");
                    const pUrl = student.photo || "https://via.placeholder.com/60?text=" + safeName.charAt(0).toUpperCase();
                    const safeClass = student.class || "N/A";
                    
                    const cleanPhone = student.phone ? String(student.phone).replace(/[^0-9]/g, '') : '';
                    const waPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
                    
                    const contactButtons = student.phone ? `
                    <div style="display: flex; gap: 8px; margin-top: 12px; justify-content: center; background: var(--bg-input); padding: 10px; border-radius: 8px; border: 1px solid var(--border-color);">
                        <a href="tel:${student.phone}" style="background: #10b981; color: white; padding: 6px 12px; border-radius: 6px; font-size: 12px; text-decoration: none; display: flex; align-items: center; gap: 6px; font-weight: bold; flex: 1; justify-content: center;">
                            <i class="fas fa-phone-alt"></i> Call
                        </a>
                        <a href="sms:${student.phone}" style="background: #3b82f6; color: white; padding: 6px 12px; border-radius: 6px; font-size: 12px; text-decoration: none; display: flex; align-items: center; gap: 6px; font-weight: bold; flex: 1; justify-content: center;">
                            <i class="fas fa-comment-alt"></i> SMS
                        </a>
                        <a href="https://wa.me/${waPhone}" target="_blank" style="background: #25d366; color: white; padding: 6px 12px; border-radius: 6px; font-size: 12px; text-decoration: none; display: flex; align-items: center; gap: 6px; font-weight: bold; flex: 1; justify-content: center;">
                            <i class="fab fa-whatsapp"></i> WhatsApp
                        </a>
                    </div>
                    ` : '';

                    allHtml += `
                    <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 12px; padding: 15px; margin-bottom: 15px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); transition: 0.2s;">
                        <div>
                            <div style="display: flex; gap: 15px; align-items: center; border-bottom: 1px dashed var(--border-color); padding-bottom: 10px; margin-bottom: 10px;">
                                <img src="${pUrl}" style="width: 50px; height: 50px; border-radius: 50%; object-fit: cover; border: 2px solid var(--primary); cursor: pointer;" onclick="event.stopPropagation(); window.openStudentProfileFromReport(${student.id})">
                                <div>
                                    <h4 onclick="event.stopPropagation(); window.openStudentProfileFromReport(${student.id})" style="margin: 0; color: var(--primary); font-size: 16px; cursor: pointer; text-decoration: underline; font-weight: bold;">
                                        ${safeName} <i class="fas fa-external-link-alt" style="font-size: 11px;"></i>
                                    </h4>
                                    <p style="margin: 2px 0 0 0; color: var(--text-muted); font-size: 11px;">${safeClass}</p>
                                </div>
                                <div onclick="window.jumpToIndividualReport('${student.id}', '${safeNameForJS}', '${pUrl}')" style="margin-left: auto; color: var(--primary); font-size: 12px; cursor: pointer; background: var(--bg-input); padding: 5px 12px; border-radius: 6px; border: 1px solid var(--border-color);">
                                    View Report <i class="fas fa-chevron-right"></i>
                                </div>
                            </div>
                        </div>

                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px;">
                            <details style="background: var(--bg-input); padding: 8px; border-radius: 8px; border: 1px solid var(--border-color);">
                                <summary style="font-size: 11px; font-weight: bold; color: var(--info); cursor: pointer; outline: none; display: flex; justify-content: space-between; align-items: center;">
                                    <span>Attendance</span> <span style="font-size: 11px;"><span style="color:var(--success);">${pCount} P</span> | <span style="color:var(--danger);">${aCount} A</span> ▾</span>
                                </summary>
                                <ul style="padding-left: 0; margin: 5px 0 0 0; max-height: 100px; overflow-y: auto; font-size: 11px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 5px;">
                                    ${attendanceHTML || "<li>No records.</li>"}
                                </ul>
                            </details>

                            <details style="background: var(--bg-input); padding: 8px; border-radius: 8px; border: 1px solid ${dueAmt > 0 ? '#fca5a5' : 'var(--border-color)'};">
                                <summary style="font-size: 11px; font-weight: bold; color: var(--success); cursor: pointer; outline: none; display: flex; justify-content: space-between; align-items: center;">
                                    <span>Fees</span> <span style="font-size: 11px;">₹${feesTotalAmount} ${dueAmt > 0 ? `<span style="color: #ef4444; font-weight: bold; margin-left: 5px;">| Due ₹${dueAmt}</span>` : ''} ▾</span>
                                </summary>
                                <ul style="padding-left: 0; margin: 5px 0 0 0; max-height: 100px; overflow-y: auto; font-size: 11px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 5px;">
                                    ${feeHTML || "<li>No payment records.</li>"}
                                </ul>
                            </details>

                            <details style="background: var(--bg-input); padding: 8px; border-radius: 8px; border: 1px solid var(--border-color);">
                                <summary style="font-size: 11px; font-weight: bold; color: var(--warning); cursor: pointer; outline: none; display: flex; justify-content: space-between; align-items: center;">
                                    <span>Practice</span> <span style="font-size: 11px;">${formatPracticeTime(pracMins)} ▾</span>
                                </summary>
                                <ul style="padding-left: 0; margin: 5px 0 0 0; max-height: 100px; overflow-y: auto; font-size: 11px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 5px;">
                                    ${practiceHTML || "<li>No records.</li>"}
                                </ul>
                            </details>

                            <details style="background: var(--bg-input); padding: 8px; border-radius: 8px; border: 1px solid var(--border-color);">
                                <summary style="font-size: 11px; font-weight: bold; color: #a855f7; cursor: pointer; outline: none; display: flex; justify-content: space-between; align-items: center;">
                                    <span>Notes</span> <span style="font-size: 11px;">${notesCount} ▾</span>
                                </summary>
                                <ul style="padding-left: 0; margin: 5px 0 0 0; max-height: 100px; overflow-y: auto; font-size: 11px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 5px;">
                                    ${notesHTML || "<li>No records.</li>"}
                                </ul>
                            </details>
                        </div>
                        ${contactButtons}
                    </div>`;
                });
                
                if (studentFoundCount === 0) {
                    allHtml += `<div style="color:red; text-align:center; padding: 20px; border: 1px dashed red; border-radius: 8px;">No data found for this period.</div>`;
                }
                
                allHtml = allHtml
                    .replace('__TOTAL_ST__', studentFoundCount)
                    .replace('__PRESENT_ST__', totalPresentStudents)
                    .replace('__ABSENT_ST__', totalAbsentStudents);

                outputDiv.innerHTML = allHtml;
            } else {
                // ==========================================
                // INDIVIDUAL STUDENT REPORT VIEW
                // ==========================================
                let student = allMyStudentsRaw.find(s => String(s.id) === String(studentId));
                if (!student) { outputDiv.innerHTML = `<div style="color:red; text-align:center;">Student details not found!</div>`; return; }

                let presentCount = 0, absentCount = 0, attendanceHTML = "", feeHTML = "";
                let notesHTML = "", notesCount = 0, feesTotalAmount = 0, pracMins = 0;
                let practiceHTML = "";

                if(typeof attendance !== 'undefined' && attendance) {
                    for (const date of Object.keys(attendance).sort().reverse()) {
                        if (isWithinRange(date)) {
                            const entry = attendance[date][studentId];
                            if (entry) {
                                const status = typeof entry === 'object' ? entry.status : entry;
                                const note = typeof entry === 'object' && entry.note ? entry.note : '';
                                if (status === 'present') { presentCount++; attendanceHTML += `<li style="margin-bottom: 5px; padding-bottom: 5px; border-bottom: 1px solid var(--border-color);"><span style="color: var(--success); font-weight: bold;">Present</span> on ${date}</li>`; }
                                if (status === 'absent') { absentCount++; attendanceHTML += `<li style="margin-bottom: 5px; padding-bottom: 5px; border-bottom: 1px solid var(--border-color);"><span style="color: var(--danger); font-weight: bold;">Absent</span> on ${date}</li>`; }
                                if (note) { notesCount++; notesHTML += `<li style="margin-bottom: 5px; padding-bottom: 5px; border-bottom: 1px solid var(--border-color);"><b>${date}:</b> ${note}</li>`; }
                            }
                        }
                    }
                }

                if(typeof fees !== 'undefined' && fees) {
                    for (const month of Object.keys(fees).sort().reverse()) {
                        const rec = fees[month][studentId];
                        if (rec && rec.status === 'paid' && isWithinRange(rec.date)) {
                            feesTotalAmount += Number(rec.amount || 0);
                            feeHTML += `<li style="margin-bottom: 5px; padding-bottom: 5px; border-bottom: 1px solid var(--border-color);">Paid <b style="color:var(--success);">₹${rec.amount}</b> on ${rec.date} <span style="font-size:10px;">(${month})</span></li>`;
                        }
                    }
                }

                if(student.practice_log && Array.isArray(student.practice_log)) {
                    [...student.practice_log].sort((a,b) => { const pD = d => { const p = d.split('/'); return p.length===3 ? new Date(p[2], p[1]-1, p[0]) : new Date(d); }; return pD(b.date) - pD(a.date); }).forEach(log => {
                        if(isWithinRange(log.date)) { 
                            pracMins += Number(log.minutes || 0); 
                            practiceHTML += `<li style="margin-bottom: 5px; padding-bottom: 5px; border-bottom: 1px solid var(--border-color);"><b>${log.date}:</b> ${log.topic || 'Practice'} <span style="color:var(--primary); font-weight:bold;">(${formatPracticeTime(log.minutes)})</span></li>`; 
                        }
                    });
                }

                let dueAmt = 0;
let iterDate = new Date(student.joining_date);
if(!isNaN(iterDate.getTime())) {
    iterDate.setDate(1);
    const now = new Date();
    while (iterDate <= now) {
        const y = iterDate.getFullYear();
        const m = iterDate.getMonth() + 1;
        const monthStr = `${y}-${m.toString().padStart(2, '0')}`;
        
        // স্টুডেন্ট ওই মাসে অ্যাক্টিভ থাকলে এবং ফিস 'paid' না থাকলে ডিউ কাউন্ট হবে
        if (window.wasStudentActiveDuringMonth(student, monthStr) && fees[monthStr]?.[student.id]?.status !== 'paid') {
            dueAmt += window.getCalculatedDueAmount(student, monthStr);
        }
        iterDate.setMonth(iterDate.getMonth() + 1);
    }
}

                if (dueAmt > 0) {
                    feeHTML += `<li style="margin-top: 8px; font-weight: bold; color: #ef4444; background: #fee2e2; padding: 6px; border-radius: 6px; text-align: center;">⚠️ Pending Due: ₹${dueAmt}</li>`;
                }

                const safeName = student.name || "Unknown";
                const photoUrl = student.photo || "https://via.placeholder.com/60?text=" + safeName.charAt(0).toUpperCase();
                const cleanPhone = student.phone ? String(student.phone).replace(/[^0-9]/g, '') : '';
                const waPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
                
                const singleContactButtons = student.phone ? `
                <div style="display: flex; gap: 8px; margin-top: 12px; justify-content: center; background: var(--bg-input); padding: 10px; border-radius: 8px; border: 1px solid var(--border-color);">
                    <a href="tel:${student.phone}" style="background: #10b981; color: white; padding: 6px 12px; border-radius: 6px; font-size: 12px; text-decoration: none; display: flex; align-items: center; gap: 6px; font-weight: bold; flex: 1; justify-content: center;">
                        <i class="fas fa-phone-alt"></i> Call
                    </a>
                    <a href="sms:${student.phone}" style="background: #3b82f6; color: white; padding: 6px 12px; border-radius: 6px; font-size: 12px; text-decoration: none; display: flex; align-items: center; gap: 6px; font-weight: bold; flex: 1; justify-content: center;">
                        <i class="fas fa-comment-alt"></i> SMS
                    </a>
                    <a href="https://wa.me/${waPhone}" target="_blank" style="background: #25d366; color: white; padding: 6px 12px; border-radius: 6px; font-size: 12px; text-decoration: none; display: flex; align-items: center; gap: 6px; font-weight: bold; flex: 1; justify-content: center;">
                        <i class="fab fa-whatsapp"></i> WhatsApp
                    </a>
                </div>
                ` : '';

                let monthText = selectedMonth === 'all' ? 'Full Year' : (selectedMonth === 'this_week' ? 'This Week' : selectedMonth);
                let periodText = selectedMonth === 'this_week' ? 'Last 7 Days' : `${monthText}-${selectedYear}`;

                outputDiv.innerHTML = `
                    <button onclick="window.goBackToAllStudentsList()" style="background: var(--bg-card); color: var(--primary); border: 1px solid var(--primary); padding: 8px 12px; border-radius: 6px; font-size: 12px; font-weight: bold; margin-bottom: 12px; cursor: pointer; display: flex; align-items: center; gap: 6px; width: fit-content; outline: none;">
                        <i class="fas fa-arrow-left"></i> Back to All Students
                    </button>

                    <div style="background: var(--bg-card); padding: 15px; border-radius: 12px; border: 1px solid var(--primary); margin-bottom: 15px;">
                        <div style="display: flex; gap: 15px; align-items: center;">
                            <img src="${photoUrl}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; border: 2px solid var(--primary); cursor: pointer;" onclick="event.stopPropagation(); window.openStudentProfileFromReport(${student.id})">
                            <div>
                                <h3 onclick="event.stopPropagation(); window.openStudentProfileFromReport(${student.id})" style="margin: 0; color: var(--primary); font-size: 16px; cursor: pointer; text-decoration: underline;">
                                    ${safeName} <i class="fas fa-external-link-alt" style="font-size: 12px;"></i>
                                </h3>
                                <p style="margin: 3px 0 0 0; color: var(--text-muted); font-size: 12px;">${student.class || ''}</p>
                                <p style="margin: 3px 0 0 0; color: var(--info); font-size: 11px; font-weight: 600;">Period: ${periodText}</p>
                            </div>
                        </div>
                        ${singleContactButtons}
                    </div>
                    
                    <details style="margin-bottom: 10px; background: var(--bg-card); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color);">
                        <summary style="font-size: 14px; font-weight: bold; color: var(--info); cursor: pointer; outline: none; display: flex; justify-content: space-between;">
                            <span><i class="fas fa-calendar-check"></i> Attendance</span>
                            <span style="font-size: 12px; font-weight: normal;"><span style="color: var(--success);">${presentCount} P</span> | <span style="color: var(--danger);">${absentCount} A</span> ▾</span>
                        </summary>
                        <ul style="padding-left: 0; margin: 10px 0 0 0; max-height: 150px; overflow-y: auto; font-size: 12px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 10px;">
                            ${attendanceHTML || "<li>No attendance records.</li>"}
                        </ul>
                    </details>

                    <details style="margin-bottom: 10px; background: var(--bg-card); padding: 12px; border-radius: 8px; border: 1px solid ${dueAmt > 0 ? '#fca5a5' : 'var(--border-color)'};">
                        <summary style="font-size: 14px; font-weight: bold; color: var(--success); cursor: pointer; outline: none; display: flex; justify-content: space-between;">
                            <span><i class="fas fa-rupee-sign"></i> Fees</span>
                            <span style="font-size: 12px; font-weight: normal;">₹${feesTotalAmount} ${dueAmt > 0 ? `<span style="color: #ef4444; font-weight: bold; margin-left: 5px;">| Due ₹${dueAmt}</span>` : ''} ▾</span>
                        </summary>
                        <ul style="padding-left: 0; margin: 10px 0 0 0; max-height: 150px; overflow-y: auto; font-size: 12px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 10px;">
                            ${feeHTML || "<li>No fee records found.</li>"}
                        </ul>
                    </details>

                    <details style="margin-bottom: 10px; background: var(--bg-card); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color);">
                        <summary style="font-size: 14px; font-weight: bold; color: var(--warning); cursor: pointer; outline: none; display: flex; justify-content: space-between;">
                            <span><i class="fas fa-stopwatch"></i> Practice Logs</span>
                            <span style="font-size: 12px; font-weight: normal;">${formatPracticeTime(pracMins)} ▾</span>
                        </summary>
                        <ul style="padding-left: 0; margin: 10px 0 0 0; max-height: 150px; overflow-y: auto; font-size: 12px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 10px;">
                            ${practiceHTML || "<li>No practice logs found.</li>"}
                        </ul>
                    </details>

                    <details style="margin-bottom: 5px; background: var(--bg-card); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color);">
                        <summary style="font-size: 14px; font-weight: bold; color: #a855f7; cursor: pointer; outline: none; display: flex; justify-content: space-between;">
                            <span><i class="fas fa-sticky-note"></i> Class Notes</span>
                            <span style="font-size: 12px; font-weight: normal;">${notesCount} Notes ▾</span>
                        </summary>
                        <ul style="padding-left: 0; margin: 10px 0 0 0; max-height: 150px; overflow-y: auto; font-size: 12px; color: var(--text-main); list-style: none; border-top: 1px dashed var(--border-color); padding-top: 10px;">
                            ${notesHTML || "<li>No class notes found.</li>"}
                        </ul>
                    </details>
                `;
            }
        } catch (err) {
            console.error(err);
            outputDiv.innerHTML = `<div style="color:red; text-align:center; padding: 20px; background: #fef2f2; border: 1px solid red; border-radius: 8px;"><b>Error Occurred!</b><br><br><span style="font-size:11px;">${err.message}</span></div>`;
        }
    }, 600);
};
// ==========================================
// OPEN DETAILED REPORT MODAL & GENERATE LIST (WITH PHOTO)
// ==========================================
window.openStudentReportModal = function() {
    const reportModal = document.getElementById('studentReportModal');
    if (reportModal) {
        reportModal.style.display = 'block';
        reportModal.style.zIndex = '3000';
        
        const studentListContainer = document.getElementById('reportStudentList');
        const allMyStudentsRaw = (typeof students !== 'undefined') ? students : [];
        
        // ডিফল্ট 'All Students' অপশন
        let listHtml = `
            <div class="report-student-item" data-name="all students" onclick="window.selectReportStudent('all', '🌟 All Students', '')" style="padding: 10px; cursor:pointer; border-bottom:1px solid #eee; display:flex; align-items:center; gap:10px;">
                <div style="width:30px; height:30px; background:var(--primary); color:#fff; border-radius:50%; display:flex; align-items:center; justify-content:center;">🌟</div>
                <span>All Students</span>
            </div>
        `;
        
        // 🟢 FIX: স্টুডেন্টের নামের সাথে ছবি দেখানোর লজিক
        allMyStudentsRaw.forEach(s => {
            const pUrl = s.photo || "https://via.placeholder.com/60?text=" + (s.name||"U").charAt(0).toUpperCase();
            listHtml += `
                <div class="report-student-item" data-name="${s.name}" onclick="window.selectReportStudent('${s.id}', '${s.name.replace(/'/g, "\\'")}', '${pUrl}')" style="padding: 10px; cursor:pointer; border-bottom:1px solid #eee; display:flex; align-items:center; gap:10px;">
                    <img src="${pUrl}" style="width:30px; height:30px; border-radius:50%; object-fit:cover; border: 1px solid var(--border-color);">
                    <span>${s.name}</span>
                </div>
            `;
        });
        
        studentListContainer.innerHTML = listHtml;
        document.getElementById('detailedReportStudentId').value = 'all';

        // 🟢 MAGIC FIX: Auto-select Current Month and Year for Detailed Report
        const now = new Date();
        const currentYear = String(now.getFullYear());
        const currentMonth = String(now.getMonth() + 1).padStart(2, '0'); // মাস দুই ডিজিটে (যেমন: 06)

        const yearDropdown = document.getElementById('detailedReportYear');
        if(yearDropdown) yearDropdown.value = currentYear;

        const monthDropdown = document.getElementById('detailedReportMonth');
        if(monthDropdown) monthDropdown.value = currentMonth;
        
        // রিপোর্ট জেনারেট করা হচ্ছে
        if (typeof window.generateDetailedStudentReport === 'function') {
            window.generateDetailedStudentReport();
        }
    }
};
// 🟢 NEW: Function to calculate total active duration (Years, Months, Days + Total Days) [FIXED SYNC]
window.calculateTotalActiveDuration = function(student) {
    if (!student || !student.joining_date) return "0 Days (0 Days)";
    const joinDate = new Date(student.joining_date);
    joinDate.setHours(0,0,0,0);
    const today = new Date();
    today.setHours(0,0,0,0);
    
    if (joinDate > today) return "0 Days (0 Days)";
    
    let activePeriods = [];
    let currentActiveStart = joinDate;

    // 🟢 পপ-আপের মতো সেম লজিকে অ্যাক্টিভ পিরিয়ডগুলো আগে বের করা হলো
    if (student.status && student.status.history && student.status.history.length > 0) {
        const historyAsc = [...student.status.history].sort((a, b) => new Date(a.date) - new Date(b.date));
        
        for (let i = 0; i < historyAsc.length; i++) {
            let hDate = new Date(historyAsc[i].date);
            hDate.setHours(0,0,0,0);
            
            if (hDate < joinDate) hDate = new Date(joinDate);

            if (historyAsc[i].status === 'Inactive' && currentActiveStart) {
                let endD = hDate > today ? today : hDate;
                if (endD >= currentActiveStart) {
                    activePeriods.push({ start: currentActiveStart, end: endD });
                }
                currentActiveStart = null;
            } else if (historyAsc[i].status === 'Active' && !currentActiveStart) {
                currentActiveStart = hDate > today ? today : hDate;
            }
        }
    }

    if (currentActiveStart && currentActiveStart <= today) {
        activePeriods.push({ start: currentActiveStart, end: today });
    }

    // 🟢 এবার সবগুলো অ্যাক্টিভ পিরিয়ডের দিন যোগ করা হলো (যাতে পপ-আপের সাথে একদম মিলে যায়)
    let activeDays = 0;
    activePeriods.forEach(p => {
        activeDays += Math.floor((p.end - p.start) / (1000 * 60 * 60 * 24)) + 1; // +1 to include both start and end days
    });

    if (activeDays <= 0) return "0 Days (0 Days)";

    // Year, Month, Day কনভার্সন
    let y = Math.floor(activeDays / 365);
    let m = Math.floor((activeDays % 365) / 30);
    let d = Math.floor((activeDays % 365) % 30);
    
    let dur = [];
    if (y > 0) dur.push(y + (y === 1 ? ' Yr' : ' Yrs'));
    if (m > 0) dur.push(m + (m === 1 ? ' Mth' : ' Mths'));
    if (d > 0) dur.push(d + (d === 1 ? ' Day' : ' Days'));
    if (dur.length === 0) dur.push('0 Days');
    
    // 🟢 ব্র্যাকেটে টোটাল দিন যোগ করা হলো
    return `${dur.join(', ')} (${activeDays} Days)`;
};
// 🟢 NEW: Function to show detailed active periods breakdown
window.showActivePeriodsDetails = function(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student || !student.joining_date) return;

    const joinDate = new Date(student.joining_date);
    joinDate.setHours(0,0,0,0);
    const today = new Date();
    today.setHours(0,0,0,0);

    let activePeriods = [];
    let currentActiveStart = joinDate;

    // স্ট্যাটাস হিস্ট্রি থেকে অ্যাক্টিভ/ইনঅ্যাক্টিভ ডেট বের করা
    if (student.status && student.status.history && student.status.history.length > 0) {
        const historyAsc = [...student.status.history].sort((a, b) => new Date(a.date) - new Date(b.date));
        
        for (let i = 0; i < historyAsc.length; i++) {
            let hDate = new Date(historyAsc[i].date);
            hDate.setHours(0,0,0,0);
            
            if (hDate < joinDate) hDate = new Date(joinDate);

            if (historyAsc[i].status === 'Inactive' && currentActiveStart) {
                let endD = hDate > today ? today : hDate;
                if (endD >= currentActiveStart) {
                    activePeriods.push({ start: currentActiveStart, end: endD, isCurrent: false });
                }
                currentActiveStart = null;
            } else if (historyAsc[i].status === 'Active' && !currentActiveStart) {
                currentActiveStart = hDate > today ? today : hDate;
            }
        }
    }

    // বর্তমানে যদি অ্যাক্টিভ থাকে, তবে আজকে পর্যন্ত কাউন্ট হবে
    if (currentActiveStart && currentActiveStart <= today) {
        activePeriods.push({ start: currentActiveStart, end: today, isCurrent: true });
    }

    if (activePeriods.length === 0) {
        Swal.fire('Info', 'No active periods found.', 'info');
        return;
    }

    // 🟢 পপ-আপের ডিজাইন তৈরি
    let html = '<div style="text-align: left; max-height: 60vh; overflow-y: auto; padding: 5px;">';
    
    // লেটেস্ট পিরিয়ডটা ওপরে দেখানোর জন্য রিভার্স করা হলো
    activePeriods.reverse().forEach(period => {
        const startStr = period.start.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
        const endStr = period.isCurrent ? 'Present' : period.end.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
        
        // 🟢 FIX: টোটাল দিনের হিসাব
        let totalPeriodDays = Math.floor((period.end - period.start) / (1000 * 60 * 60 * 24)) + 1; // +1 দিন ধরা হলো

        // Year, Month, Day ক্যালকুলেশন
        let y = period.end.getFullYear() - period.start.getFullYear();
        let m = period.end.getMonth() - period.start.getMonth();
        let d = period.end.getDate() - period.start.getDate();

        if (d < 0) { 
            m--; 
            const lm = new Date(period.end.getFullYear(), period.end.getMonth(), 0); 
            d += lm.getDate(); 
        }
        if (m < 0) { y--; m += 12; }
        
        let dur = [];
        if (y > 0) dur.push(y + (y === 1 ? ' Yr' : ' Yrs'));
        if (m > 0) dur.push(m + (m === 1 ? ' Mth' : ' Mths'));
        if (d > 0) dur.push(d + (d === 1 ? ' Day' : ' Days'));
        if (dur.length === 0) dur.push('0 Days');

        const statusBadge = period.isCurrent 
            ? `<span style="background:var(--success); color:white; padding:2px 6px; border-radius:4px; font-size:10px;">Current</span>`
            : `<span style="background:var(--text-muted); color:white; padding:2px 6px; border-radius:4px; font-size:10px;">Past</span>`;

        html += `
            <div style="background: var(--bg-card); padding: 12px; border-radius: 8px; border-left: 4px solid var(--success); margin-bottom: 10px; border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); box-shadow: 0 2px 4px rgba(0,0,0,0.04);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                    <div style="font-weight: 700; color: var(--text-main); font-size: 14px;">${startStr} - ${endStr}</div>
                    ${statusBadge}
                </div>
                <div style="font-size: 12px; color: var(--success); font-weight: 600;"><i class="fas fa-history"></i> Duration: ${dur.join(', ')} <span style="color:#0ea5e9;">(${totalPeriodDays} Days)</span></div>
            </div>
        `;
    });
    
    html += '</div>';

    Swal.fire({
        title: 'Active Periods Details',
        html: html,
        showCloseButton: true,
        confirmButtonText: 'Close',
        confirmButtonColor: 'var(--primary)'
    });
};
// 🟢 NEW: Function to show detailed INACTIVE periods breakdown
window.showInactivePeriodsDetails = function(studentId) {
    const student = students.find(s => s.id === studentId);
    if (!student || !student.joining_date) return;

    const joinDate = new Date(student.joining_date);
    joinDate.setHours(0,0,0,0);
    const today = new Date();
    today.setHours(0,0,0,0);

    let inactivePeriods = [];
    let currentInactiveStart = null;

    // স্ট্যাটাস হিস্ট্রি থেকে ইনঅ্যাক্টিভ ডেট বের করা
    if (student.status && student.status.history && student.status.history.length > 0) {
        const historyAsc = [...student.status.history].sort((a, b) => new Date(a.date) - new Date(b.date));
        
        for (let i = 0; i < historyAsc.length; i++) {
            let hDate = new Date(historyAsc[i].date);
            hDate.setHours(0,0,0,0);
            
            if (hDate < joinDate) hDate = new Date(joinDate);

            if (historyAsc[i].status === 'Inactive' && !currentInactiveStart) {
                currentInactiveStart = hDate > today ? today : hDate;
            } else if (historyAsc[i].status === 'Active' && currentInactiveStart) {
                let endD = hDate > today ? today : hDate;
                if (endD >= currentInactiveStart) {
                    inactivePeriods.push({ start: currentInactiveStart, end: endD, isCurrent: false });
                }
                currentInactiveStart = null;
            }
        }
    }

    // বর্তমানে যদি ইনঅ্যাক্টিভ থাকে, তবে আজকে পর্যন্ত কাউন্ট হবে
    if (currentInactiveStart && currentInactiveStart <= today) {
        inactivePeriods.push({ start: currentInactiveStart, end: today, isCurrent: true });
    }

    if (inactivePeriods.length === 0) {
        Swal.fire('Info', 'No inactive periods found.', 'info');
        return;
    }

    // 🟢 পপ-আপের ডিজাইন তৈরি (Red/Danger theme)
    let html = '<div style="text-align: left; max-height: 60vh; overflow-y: auto; padding: 5px;">';
    
    // লেটেস্ট পিরিয়ডটা ওপরে দেখানোর জন্য রিভার্স করা হলো
    inactivePeriods.reverse().forEach(period => {
        const startStr = period.start.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
        const endStr = period.isCurrent ? 'Present' : period.end.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
        
        // টোটাল ইনঅ্যাক্টিভ দিন
        let totalPeriodDays = Math.floor((period.end - period.start) / (1000 * 60 * 60 * 24)); 

        // Year, Month, Day ক্যালকুলেশন
        let y = period.end.getFullYear() - period.start.getFullYear();
        let m = period.end.getMonth() - period.start.getMonth();
        let d = period.end.getDate() - period.start.getDate();

        if (d < 0) { 
            m--; 
            const lm = new Date(period.end.getFullYear(), period.end.getMonth(), 0); 
            d += lm.getDate(); 
        }
        if (m < 0) { y--; m += 12; }
        
        let dur = [];
        if (y > 0) dur.push(y + (y === 1 ? ' Yr' : ' Yrs'));
        if (m > 0) dur.push(m + (m === 1 ? ' Mth' : ' Mths'));
        if (d > 0) dur.push(d + (d === 1 ? ' Day' : ' Days'));
        if (dur.length === 0) dur.push('0 Days');

        const statusBadge = period.isCurrent 
            ? `<span style="background:var(--danger); color:white; padding:2px 6px; border-radius:4px; font-size:10px;">Currently Inactive</span>`
            : `<span style="background:var(--text-muted); color:white; padding:2px 6px; border-radius:4px; font-size:10px;">Past</span>`;

        html += `
            <div style="background: var(--bg-card); padding: 12px; border-radius: 8px; border-left: 4px solid var(--danger); margin-bottom: 10px; border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); box-shadow: 0 2px 4px rgba(0,0,0,0.04);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                    <div style="font-weight: 700; color: var(--text-main); font-size: 14px;">${startStr} - ${endStr}</div>
                    ${statusBadge}
                </div>
                <div style="font-size: 12px; color: var(--danger); font-weight: 600;"><i class="fas fa-history"></i> Duration: ${dur.join(', ')} <span style="color:#ef4444;">(${totalPeriodDays} Days)</span></div>
            </div>
        `;
    });
    
    html += '</div>';

    Swal.fire({
        title: 'Inactive Periods Details',
        html: html,
        showCloseButton: true,
        confirmButtonText: 'Close',
        confirmButtonColor: 'var(--danger)' // লাল রঙের বাটন
    });
};
// ==========================================
// 🟢 ONLINE EXAM SYSTEM (WITH DRAFT, EDIT, MARKS & CERTIFICATE)
// ==========================================

window.onlineExams = []; 
window.currentExamDraft = null;
window.currentExamTop3ForPublish = [];

// ১. এক্সাম তৈরির প্রথম ধাপ (নাম এবং সময় সেট করা)
window.openCreateOnlineExamModal = function() {
    let activeSt = students.filter(s => window.isStudentCurrentlyActive(s)).sort((a,b) => a.name.localeCompare(b.name));
    
    let studentCheckboxes = activeSt.map(s => {
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        return `
        <label class="exam-student-item" style="display:flex; align-items:center; gap:12px; padding:8px 10px; border-bottom:1px dashed var(--border-color); cursor:pointer; transition:background 0.2s;">
            <input type="checkbox" class="exam-student-cb" value="${s.id}" checked style="width:18px; height:18px; accent-color:var(--primary); cursor:pointer; flex-shrink:0;">
            <img src="${photoSrc}" style="width: 35px; height: 35px; border-radius: 50%; object-fit: cover; border: 1px solid #cbd5e1; flex-shrink: 0; background: #fff;">
            <div style="line-height: 1.2; flex-grow: 1;">
                <span class="exam-student-name" style="font-size:14px; font-weight:700; color:var(--text-main);">${s.name}</span><br>
                <span style="font-size:11px; color:var(--text-muted); font-weight:600;">(${s.class || 'Music'})</span>
            </div>
        </label>
        `;
    }).join('');

    if (activeSt.length === 0) {
        studentCheckboxes = `<div style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 13px;">No active students found</div>`;
    }

    Swal.fire({
        title: 'Create Online Exam',
        html: `
            <div style="text-align: left; max-height: 70vh; overflow-y: auto; padding-right: 5px;">
                <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Exam Name:</label>
                <input id="exam-title" class="swal2-input" placeholder="e.g. Guitar Weekly Test" style="width:100%; margin: 5px 0 15px 0; font-size: 14px; box-sizing: border-box;">
                
                <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Subject:</label>
                <input id="exam-subject" class="swal2-input" placeholder="e.g. Guitar, Keyboard" style="width:100%; margin: 5px 0 15px 0; font-size: 14px; box-sizing: border-box;">
                
                <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Time per Q (Sec):</label>
                <input id="exam-timer" type="number" class="swal2-input" placeholder="e.g. 30" value="30" style="width:100%; margin: 5px 0 15px 0; font-size: 14px; box-sizing: border-box;">

                <div style="background:var(--bg-card); padding:12px; border-radius:10px; border:1px solid var(--border-color); margin-top:10px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <label style="font-size:13px; font-weight:800; color:var(--primary); margin:0;">Assign to Students:</label>
                        <label style="font-size:11px; font-weight:bold; color:var(--text-main); cursor:pointer; display:flex; align-items:center; gap:5px; background:var(--bg-body); padding:3px 8px; border-radius:4px; border:1px solid var(--border-color);">
                            <input type="checkbox" checked onchange="window.toggleAllExamStudents(this)" style="accent-color:var(--primary); cursor:pointer;"> Select All
                        </label>
                    </div>
                    <input type="text" id="search-exam-student" placeholder="🔍 Search student by name..." class="swal2-input" onkeyup="window.filterExamStudentList()" style="width: 100%; margin: 0 0 10px 0; font-size: 13px; height: 38px; border-radius: 8px; box-sizing: border-box; background: var(--bg-body);">
                    <div id="exam-student-list-container" style="max-height: 160px; overflow-y: auto; background: var(--bg-body); padding: 5px; border-radius: 8px; border: 1px solid var(--border-color);">
                        ${studentCheckboxes}
                    </div>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Next: Draft Questions <i class="fas fa-arrow-right"></i>',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: '#ef4444',
        preConfirm: () => {
            const title = document.getElementById('exam-title').value.trim();
            const subject = document.getElementById('exam-subject').value.trim();
            const timer = parseInt(document.getElementById('exam-timer').value);
            const assignedStudents = Array.from(document.querySelectorAll('.exam-student-cb:checked')).map(cb => parseInt(cb.value));

            if (!title || !subject || isNaN(timer) || assignedStudents.length === 0) {
                Swal.showValidationMessage('Please fill all details and select at least 1 student.');
                return false;
            }
            return { title, subject, timer, assignedStudents, questions: [] };
        }
    }).then((res) => {
        if (res.isConfirmed) {
            window.currentExamDraft = res.value;
            window.openExamDraftArea(); // 🟢 ড্রাফট এরিয়া ওপেন হবে
        }
    });
};

window.filterExamStudentList = function() {
    const filter = document.getElementById('search-exam-student').value.toUpperCase();
    document.querySelectorAll('.exam-student-item').forEach(item => {
        const name = item.querySelector('.exam-student-name').textContent.toUpperCase();
        item.style.display = (name.indexOf(filter) > -1) ? "flex" : "none";
    });
};

window.toggleAllExamStudents = function(source) {
    document.querySelectorAll('.exam-student-cb').forEach(cb => {
        const parentItem = cb.closest('.exam-student-item');
        if (parentItem && parentItem.style.display !== 'none') {
            cb.checked = source.checked;
        }
    });
};

// ২. ড্রাফট এরিয়া (Draft Dashboard)
window.openExamDraftArea = function() {
    let qListHtml = '<div style="max-height: 350px; overflow-y: auto; text-align: left; padding: 5px;">';
    let totalMarks = 0;
    
    if (window.currentExamDraft.questions.length === 0) {
        qListHtml += '<div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight:bold; background: var(--bg-card); border-radius: 8px; border: 1px dashed var(--border-color);">No questions added yet.<br>Click below to add your first question!</div>';
    } else {
        window.currentExamDraft.questions.forEach((q, index) => {
            totalMarks += parseInt(q.marks);
            qListHtml += `
                <div style="background:var(--bg-card); border:1px solid var(--border-color); padding:12px; border-radius:10px; margin-bottom:10px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom: 1px dashed var(--border-color); padding-bottom:5px;">
                        <strong style="font-size:13px; color:var(--text-main);">Q${index + 1}. <span style="color:var(--primary); background:rgba(99, 102, 241, 0.1); padding:2px 6px; border-radius:4px;">${q.marks} Marks</span></strong>
                        <div style="display:flex; gap:8px;">
                            <button onclick="window.openQuestionEditor(${index})" style="background:var(--bg-input); border:1px solid #cbd5e1; color:var(--warning); cursor:pointer; padding:4px 8px; border-radius:6px; font-size:12px;" title="Edit"><i class="fas fa-edit"></i></button>
                            <button onclick="window.deleteDraftQuestion(${index})" style="background:var(--bg-input); border:1px solid #cbd5e1; color:var(--danger); cursor:pointer; padding:4px 8px; border-radius:6px; font-size:12px;" title="Delete"><i class="fas fa-trash"></i></button>
                        </div>
                    </div>
                    <div style="font-size:14px; color:var(--text-main); font-weight:600; line-height:1.4;">${q.questionText}</div>
                </div>
            `;
        });
    }
    qListHtml += '</div>';

    Swal.fire({
        title: 'Exam Draft Area',
        html: `
            <div style="text-align:left; margin-bottom:15px; font-size:13px; color:var(--text-main); background: #f8fafc; padding: 10px; border-radius: 8px; border-left: 4px solid var(--primary);">
                <strong>Title:</strong> ${window.currentExamDraft.title} <br>
                <strong>Total Questions:</strong> ${window.currentExamDraft.questions.length} &nbsp;|&nbsp; <strong>Total Marks:</strong> ${totalMarks}
            </div>
            ${qListHtml}
            <button onclick="window.openQuestionEditor(-1)" style="width:100%; background:var(--bg-input); border:2px dashed var(--primary); color:var(--primary); padding:12px; border-radius:10px; font-weight:bold; font-size:15px; cursor:pointer; margin-top:15px; transition:0.2s;">
                <i class="fas fa-plus-circle"></i> Add New Question
            </button>
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-bullhorn"></i> Publish Final Exam',
        confirmButtonColor: 'var(--success)',
        cancelButtonText: 'Cancel',
        cancelButtonColor: '#64748b',
        preConfirm: () => {
            if(window.currentExamDraft.questions.length === 0) {
                Swal.showValidationMessage('Please add at least 1 question before publishing!');
                return false;
            }
            return true;
        }
    }).then((res) => {
        if (res.isConfirmed) {
            window.publishFinalExam(totalMarks);
        }
    });
};

// ৩. নতুন প্রশ্ন তৈরি বা পুরনো প্রশ্ন এডিট করা
window.openQuestionEditor = function(index) {
    let isEdit = index >= 0;
    let q = isEdit ? window.currentExamDraft.questions[index] : { questionText: '', options: {A:'', B:'', C:'', D:''}, correctAnswer: 'A', marks: 5 };

    Swal.fire({
        title: isEdit ? 'Edit Question' : 'Add Question',
        html: `
            <div style="text-align: left;">
                <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Question Text:</label>
                <textarea id="q-text" class="swal2-textarea" style="width:100%; margin: 5px 0 10px 0; font-size:14px; box-sizing: border-box; padding:10px;">${q.questionText}</textarea>
                
                <div style="margin-bottom:15px;">
                    <label style="font-size:12px; font-weight:bold; color:var(--text-muted);">Marks for this Question:</label>
                    <input id="q-marks" type="number" class="swal2-input" value="${q.marks}" style="width:100%; margin: 5px 0 0 0; font-size:16px; font-weight:bold; color:var(--primary); box-sizing: border-box;">
                </div>

                <input id="q-optA" class="swal2-input" placeholder="Option A *" value="${q.options.A}" style="width:100%; margin: 5px 0; box-sizing: border-box;">
                <input id="q-optB" class="swal2-input" placeholder="Option B *" value="${q.options.B}" style="width:100%; margin: 5px 0; box-sizing: border-box;">
                <input id="q-optC" class="swal2-input" placeholder="Option C (Optional)" value="${q.options.C || ''}" style="width:100%; margin: 5px 0; box-sizing: border-box;">
                <input id="q-optD" class="swal2-input" placeholder="Option D (Optional)" value="${q.options.D || ''}" style="width:100%; margin: 5px 0; box-sizing: border-box;">
                
                <label style="font-size:12px; font-weight:bold; margin-top:10px; display:block; color:var(--text-muted);">Correct Answer:</label>
                <select id="q-correct" class="swal2-select" style="width:100%; margin: 5px 0; box-sizing: border-box; font-weight:bold; color:var(--success);">
                    <option value="A" ${q.correctAnswer==='A'?'selected':''}>Option A</option>
                    <option value="B" ${q.correctAnswer==='B'?'selected':''}>Option B</option>
                    <option value="C" ${q.correctAnswer==='C'?'selected':''}>Option C</option>
                    <option value="D" ${q.correctAnswer==='D'?'selected':''}>Option D</option>
                </select>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: isEdit ? 'Update Question' : 'Save Question',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: '#ef4444',
        allowOutsideClick: false,
        preConfirm: () => {
            const text = document.getElementById('q-text').value.trim();
            const optA = document.getElementById('q-optA').value.trim();
            const optB = document.getElementById('q-optB').value.trim();
            const marks = parseInt(document.getElementById('q-marks').value);
            
            if (!text || !optA || !optB || isNaN(marks) || marks <= 0) {
                Swal.showValidationMessage('Question, Option A, Option B, and valid Marks are required!');
                return false;
            }
            
            return {
                questionText: text,
                marks: marks,
                options: {
                    A: optA,
                    B: optB,
                    C: document.getElementById('q-optC').value.trim(),
                    D: document.getElementById('q-optD').value.trim()
                },
                correctAnswer: document.getElementById('q-correct').value
            };
        }
    }).then((res) => {
        if(res.isConfirmed) {
            if (isEdit) window.currentExamDraft.questions[index] = res.value; 
            else window.currentExamDraft.questions.push(res.value); 
        }
        window.openExamDraftArea(); 
    });
};

window.deleteDraftQuestion = function(index) {
    window.currentExamDraft.questions.splice(index, 1);
    window.openExamDraftArea(); 
};

// 🟢 FIX 1: Admin Exam Publish Logic (Success Popup Fix)
window.publishFinalExam = async function(examTotalMarks) {
    window.currentExamDraft.totalMarks = examTotalMarks; 
    const newExamId = 'EXAM_' + Date.now();
    window.currentExamDraft.id = newExamId;
    window.currentExamDraft.date = new Date().toISOString();
    
    const user = firebase.auth().currentUser;
    const targetUid = user ? user.uid : DOC_ID;

    Swal.fire({ title: 'Publishing Exam...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

    try {
        await db.collection('music_classes').doc(targetUid).collection('active_exams').doc(newExamId).set(window.currentExamDraft);
        
        Swal.close(); // 🟢 আগের লোডিং পপআপটি বন্ধ করতে হবে
        setTimeout(() => {
            Swal.fire('Success', 'Exam published to selected students successfully!', 'success');
        }, 300);
        
    } catch(e) {
        Swal.close();
        setTimeout(() => {
            Swal.fire('Error', 'Failed to publish exam. Please check connection.', 'error');
        }, 300);
    }
};

// ==========================================
// 🟢 EXAM RANKING MODAL & LIST
// ==========================================

window.openExamRankingModal = function() {
    let allExams = new Set();
    students.forEach(s => {
        if(s.exams) s.exams.forEach(e => allExams.add(e.examName));
    });

    let options = '<option value="" disabled selected>-- Select an Exam --</option>';
    [...allExams].forEach(ex => {
        options += `<option value="${ex}">${ex}</option>`;
    });

    Swal.fire({
        title: '<div style="font-size:24px; font-weight:800; color:var(--text-main); margin-bottom:10px;"><i class="fas fa-trophy" style="color:#f59e0b; font-size:28px;"></i> Exam Rankings</div>',
        html: `
            <div style="padding: 10px 5px;">
                <select id="exam-rank-select" onchange="window.renderExamRankingList(this.value)" style="width: 100%; padding: 14px; font-size: 16px; font-weight: 600; color: #065f46; background: #d1fae5; border: 1px solid #10b981; border-radius: 12px; outline: none; cursor: pointer; appearance: none; -webkit-appearance: none; text-align: center; box-shadow: inset 0 2px 4px rgba(16, 185, 129, 0.1), 0 2px 4px rgba(0,0,0,0.02); transition: 0.2s;">
                    ${options}
                </select>
                <p style="text-align:center; color:var(--text-muted); font-size:13px; font-weight:500; margin-top: 15px;">
                    Select an exam to view student ranks.
                </p>
                <div id="exam-rank-list" style="max-height: 300px; overflow-y: auto; text-align: left; margin-top: 15px;">
                </div>
            </div>
        `,
        showConfirmButton: false,
        showCloseButton: true,
        width: '95%',
        background: 'var(--bg-card)',
        padding: '20px 10px'
    });
};

// ==========================================
// 🟢 EXAM RANKING LIST (WITH LIVE STATUS BADGE)
// ==========================================
window.renderExamRankingList = function(examName) {
    const listContainer = document.getElementById('exam-rank-list');
    if (!listContainer) return;

    let examResults = [];
    students.forEach(s => {
        if (s.exams && s.exams.length > 0) {
            const ex = s.exams.find(e => e.examName === examName);
            if (ex) {
                examResults.push({ student: s, result: ex });
            }
        }
    });

    if (examResults.length === 0) {
        listContainer.innerHTML = '<p style="text-align:center; color:gray; padding:20px; font-weight: 500;">No students have completed this exam yet.</p>';
        return;
    }

    examResults.sort((a, b) => {
        const scoreA = a.result.obtainedMarks !== undefined ? a.result.obtainedMarks : (a.result.score || 0);
        const scoreB = b.result.obtainedMarks !== undefined ? b.result.obtainedMarks : (b.result.score || 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        const timeA = a.result.timeTakenSeconds || 999999;
        const timeB = b.result.timeTakenSeconds || 999999;
        return timeA - timeB;
    });

    window.currentExamTop3ForPublish = examResults.slice(0, 3).map((item, index) => {
        const res = item.result;
        return {
            id: item.student.id, name: item.student.name, photo: item.student.photo,
            rank: index + 1, score: res.obtainedMarks !== undefined ? res.obtainedMarks : (res.score || 0),
            total: res.totalMarks !== undefined ? res.totalMarks : (res.total || 0), percentage: res.percentage
        };
    });

    // 🟢 ম্যাজিক: চেক করা হচ্ছে এই এক্সামটি পোর্টালে পাবলিশ আছে কিনা
    let isPublished = false;
    if (typeof globalData !== 'undefined' && globalData.published_exam_ranking) {
        if (globalData.published_exam_ranking.examName === examName) {
            isPublished = true;
        }
    }

    // 🟢 লাইভ স্ট্যাটাস ব্যাজ ডিজাইন
    let statusBadgeHtml = isPublished 
        ? `<div style="text-align:center; margin-bottom: 20px; animation: fadeIn 0.3s;">
               <span style="background: #dcfce7; color: #166534; padding: 6px 15px; border-radius: 20px; font-size: 13px; font-weight: 800; border: 1px solid #bbf7d0; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 2px 5px rgba(22, 101, 52, 0.1);">
                   <i class="fas fa-globe" style="color: #10b981;"></i> Published to Student Portal
               </span>
           </div>`
        : `<div style="text-align:center; margin-bottom: 20px; animation: fadeIn 0.3s;">
               <span style="background: #fef2f2; color: #991b1b; padding: 6px 15px; border-radius: 20px; font-size: 13px; font-weight: 800; border: 1px solid #fecaca; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 2px 5px rgba(153, 27, 27, 0.1);">
                   <i class="fas fa-eye-slash" style="color: #ef4444;"></i> Hidden from Portal
               </span>
           </div>`;

    let html = statusBadgeHtml; //ব্যাজটি সবার ওপরে যোগ করা হলো

    examResults.forEach((item, index) => {
        const s = item.student;
        const res = item.result;
        const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/40?text=S';
        
        let rankIcon = '';
        let borderStyle = 'border: 1px solid var(--border-color);';
        let isTop3 = index < 3;

        if (index === 0) {
            rankIcon = `<svg width="24" height="28" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 0 L12 12 L20 0 H24 L12 16 L0 0 H4 Z" fill="#3b82f6"/><circle cx="12" cy="18" r="8" fill="#fbbf24"/><text x="12" y="21.5" fill="white" font-size="10" font-weight="bold" font-family="sans-serif" text-anchor="middle">1</text></svg>`;
            borderStyle = 'border: 2px solid #fbbf24; box-shadow: 0 4px 10px rgba(251, 191, 36, 0.15);';
        } else if (index === 1) {
            rankIcon = `<svg width="24" height="28" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 0 L12 12 L20 0 H24 L12 16 L0 0 H4 Z" fill="#3b82f6"/><circle cx="12" cy="18" r="8" fill="#94a3b8"/><text x="12" y="21.5" fill="white" font-size="10" font-weight="bold" font-family="sans-serif" text-anchor="middle">2</text></svg>`;
            borderStyle = 'border: 2px solid #cbd5e1; box-shadow: 0 4px 10px rgba(203, 213, 225, 0.15);';
        } else if (index === 2) {
            rankIcon = `<svg width="24" height="28" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 0 L12 12 L20 0 H24 L12 16 L0 0 H4 Z" fill="#3b82f6"/><circle cx="12" cy="18" r="8" fill="#d97706"/><text x="12" y="21.5" fill="white" font-size="10" font-weight="bold" font-family="sans-serif" text-anchor="middle">3</text></svg>`;
            borderStyle = 'border: 2px solid #b45309; box-shadow: 0 4px 10px rgba(180, 83, 9, 0.15);';
        } else {
            rankIcon = `<div style="font-size:16px; font-weight:900; color:#64748b; background:#f1f5f9; width: 30px; height: 30px; display:flex; align-items:center; justify-content:center; border-radius:50%;">#${index + 1}</div>`;
        }

        const scoreDisplay = res.obtainedMarks !== undefined ? res.obtainedMarks : (res.score || 0);
        const totalDisplay = res.totalMarks !== undefined ? res.totalMarks : (res.total || 0);
        const timeDisplay = res.timeTaken ? res.timeTaken : 'N/A';
        const percentColor = res.percentage >= 40 ? '#10b981' : '#ef4444';

       // 🟢 বাটন ডিজাইন (দুটি সারি - Row 1 ও Row 2)
        let actionButtons = `
        <div style="display:flex; flex-direction:column; gap:10px; margin-top:12px; padding-top:12px; border-top:1px dashed var(--border-color); width:100%; box-sizing:border-box;">
            
            <!-- Row 1: Certificate ও Marksheet -->
            <div style="display:flex; gap:10px; width: 100%;">
                ${isTop3 ? `<button onclick="window.generateExamCertificate(${s.id},${index+1}, '${examName.replace(/'/g, "\\'")}',${scoreDisplay}, ${totalDisplay},${res.percentage})" style="background:#f59e0b; color:white; border:none; padding:10px 0; border-radius:8px; font-size:13px; font-weight:bold; display:flex; align-items:center; justify-content:center; gap:6px; cursor:pointer; box-shadow:0 4px 6px rgba(245,158,11,0.25); flex:1; white-space:nowrap; overflow:hidden;"><i class="fas fa-award"></i> Certificate</button>` : ''}
                
                <button onclick="window.generateMarksheetPDF(${s.id}, '${examName.replace(/'/g, "\\'")}')" style="background:#3b82f6; color:white; border:none; padding:10px 0; border-radius:8px; font-size:13px; font-weight:bold; display:flex; align-items:center; justify-content:center; gap:6px; cursor:pointer; box-shadow:0 4px 6px rgba(59,130,246,0.25); flex:1; white-space:nowrap; overflow:hidden;"><i class="fas fa-file-pdf"></i> Marksheet</button>
            </div>
            
            <!-- Row 2: WhatsApp ও SMS -->
            <div style="display:flex; gap:10px; width: 100%;">
                <button onclick="window.sendExamRankMsg('wa', ${s.id}, ${index+1}, '${examName.replace(/'/g, "\\'")}', ${scoreDisplay}, ${totalDisplay})" style="background:#25D366; color:white; border:none; padding:10px 0; border-radius:8px; font-size:13px; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 4px 6px rgba(37,211,102,0.3); flex:1;" title="Send WhatsApp"><i class="fab fa-whatsapp" style="font-size:16px;"></i> WhatsApp</button>

                <button onclick="window.sendExamRankMsg('sms', ${s.id}, ${index+1}, '${examName.replace(/'/g, "\\'")}', ${scoreDisplay}, ${totalDisplay})" style="background:#0ea5e9; color:white; border:none; padding:10px 0; border-radius:8px; font-size:13px; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 4px 6px rgba(14,165,233,0.3); flex:1;" title="Send SMS"><i class="fas fa-sms"></i> SMS</button>
            </div>
            
        </div>
        `;

        html += `
        <div style="padding:15px; background:var(--bg-card); border-radius:12px; margin-bottom:15px; ${borderStyle} box-shadow:0 2px 8px rgba(0,0,0,0.05);">
            
            <!-- 🟢 Top Row: Rank, Photo, Name & Subject -->
            <div style="display:flex; gap:12px; align-items:center; width: 100%;">
                <div style="width:30px; display:flex; justify-content:center; flex-shrink: 0;">${rankIcon}</div>
                <img src="${photoSrc}" style="width:55px; height:55px; border-radius:50%; object-fit:cover; border:2px solid #cbd5e1; flex-shrink: 0; background: #fff; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="flex: 1; min-width: 0;">
                    <div style="font-weight:900; font-size:16px; color:#064e3b; word-wrap: break-word; white-space: normal; line-height: 1.3;">${s.name}</div>
                    <div style="font-size:12px; color:var(--text-muted); font-weight: 700; margin-top: 4px;">${s.class || 'Music'}</div>
                    <div style="font-size:11px; color:var(--text-muted); font-weight: 600; margin-top: 2px;"><i class="far fa-clock"></i> Time: ${timeDisplay}</div>
                </div>
            </div>

            <!-- 🟢 Middle Row: Compact Marks & Delete Button -->
            <div style="display:flex; align-items:center; justify-content:space-between; background: var(--bg-body); padding: 10px 15px; border-radius: 10px; border: 1px dashed var(--border-color); margin-top: 15px;">
                
                <div style="display:flex; align-items:center; gap:15px;">
                    <!-- Marks Block -->
                    <div style="text-align:center;">
                        <div style="font-size:11px; font-weight:800; color:var(--text-muted); text-transform:uppercase;">MARKS</div>
                        <div style="font-size:20px; font-weight:900; color:var(--primary); line-height: 1.2;">${scoreDisplay}<span style="font-size:14px; color:#64748b;">/${totalDisplay}</span></div>
                    </div>
                    
                    <!-- Percentage Block -->
                    <div style="text-align:center;">
                        <div style="font-size:11px; font-weight:800; color:var(--text-muted); text-transform:uppercase;">%</div>
                        <div style="font-size:14px; font-weight:900; color:${percentColor}; background: #fff; padding: 3px 8px; border-radius: 6px; border: 1px solid ${percentColor}40; margin-top: 2px;">${res.percentage}%</div>
                    </div>
                </div>

                <!-- Delete Button -->
                <button onclick="window.deleteStudentExamResult(${s.id}, '${examName.replace(/'/g, "\\'")}')" style="background:none; border:none; color:#ef4444; font-size:18px; cursor:pointer; padding:0;" title="Delete Result"><i class="fas fa-trash-alt"></i></button>
            </div>
            </div>

            <!-- 🟢 Bottom Row: Action Buttons -->
            ${actionButtons}
        </div>
        `;
    });

    // 🟢 বাটনগুলো ডাইনামিক করা হয়েছে
    let publishBtnHtml = isPublished 
        ? `<button onclick="window.showFastToast('Already Published!', true)" style="background: #9ca3af; color: white; border: none; padding: 14px; border-radius: 12px; font-size: 15px; font-weight: 900; cursor: not-allowed; display:flex; align-items:center; justify-content:center; gap:8px;">
            <i class="fas fa-check-circle"></i> Already Published
           </button>`
        : `<button onclick="window.publishExamRankingsToPortal('${examName}')" style="background: linear-gradient(135deg, #8b5cf6, #6366f1); color: white; border: none; padding: 14px; border-radius: 12px; font-size: 15px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 10px rgba(139, 92, 246, 0.3); display:flex; align-items:center; justify-content:center; gap:8px;">
            <i class="fas fa-bullhorn"></i> Publish Top 3 to Portal
           </button>`;

    html += `
    <div style="display:flex; flex-direction:column; gap:12px; margin-top:25px; border-top:1px dashed var(--border-color); padding-top:20px;">
        ${publishBtnHtml}
        <button onclick="window.hideExamRankingsFromPortal()" style="background: transparent; color: #ef4444; border: 2px solid #fca5a5; padding: 14px; border-radius: 12px; font-size: 15px; font-weight: bold; cursor: pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
            <i class="fas fa-eye-slash"></i> Hide Exam from Portal
        </button>
        <button onclick="window.deleteEntireExam('${examName}')" style="background: #fee2e2; color: #b91c1c; border: 1px dashed #ef4444; padding: 10px; border-radius: 12px; font-size: 13px; font-weight: bold; cursor: pointer; margin-top:10px;">
            <i class="fas fa-trash"></i> Delete This Entire Exam
        </button>
    </div>
    `;

    listContainer.innerHTML = html;
};

// =========================================================================
// 🟢 CUSTOM FAST TOAST MESSAGE (Swal.fire Overload Fix)
// =========================================================================
window.showFastToast = function(msg, isError = false) {
    let bg = isError ? '#ef4444' : '#10b981';
    let icon = isError ? 'fa-exclamation-circle' : 'fa-check-circle';
    let toast = document.createElement('div');
    toast.innerHTML = `<i class="fas ${icon}"></i> ${msg}`;
    toast.style.cssText = `position:fixed; top:20px; right:20px; background:${bg}; color:white; padding:12px 20px; border-radius:8px; font-family:'Poppins', sans-serif; font-weight:bold; font-size:14px; box-shadow:0 4px 15px rgba(0,0,0,0.3); z-index:9999999; transition: transform 0.3s ease, opacity 0.3s ease; transform: translateX(100%); opacity: 0; display:flex; align-items:center; gap:8px; pointer-events:none;`;
    document.body.appendChild(toast);
    
    // অ্যানিমেশন দিয়ে স্লাইড করে আসবে
    setTimeout(() => { toast.style.transform = 'translateX(0)'; toast.style.opacity = '1'; }, 50);
    // আড়াই সেকেন্ড পর চলে যাবে
    setTimeout(() => { 
        toast.style.transform = 'translateX(100%)'; toast.style.opacity = '0'; 
        setTimeout(() => toast.remove(), 300); 
    }, 2500);
};

// =========================================================================
// 🟢 PUBLISH EXAM TO PORTAL (INSTANT OFFLINE QUEUE)
// =========================================================================
window.publishExamRankingsToPortal = function(examName) {
    if(!window.currentExamTop3ForPublish || window.currentExamTop3ForPublish.length === 0) {
        window.showFastToast('No students to publish!', true); 
        return;
    }

    const cleanTopStudents = window.currentExamTop3ForPublish.map(st => ({
        id: st.id || Date.now(), name: st.name || 'Unknown', photo: st.photo || null,
        rank: st.rank || 0, score: st.score || 0, total: st.total || 0, percentage: st.percentage || 0
    }));

    const dataToSave = { examName: examName || 'Exam', topStudents: cleanTopStudents, publishedAt: new Date().toISOString() };
    
    // ১. লোকাল মেমোরি আপডেট
    if (typeof globalData === 'undefined') window.globalData = {};
    window.globalData.published_exam_ranking = dataToSave;

    // ২. UI রিফ্রেশ এবং সাকসেস মেসেজ
    window.renderExamRankingList(examName);
    window.showFastToast('Published to Portals successfully!');

    // ৩. 🟢 সরাসরি ফায়ারবেসে কমান্ড (কোনো setTimeout বা Delay ছাড়া)
    const targetUid = firebase.auth().currentUser ? firebase.auth().currentUser.uid : (typeof DOC_ID !== 'undefined' ? DOC_ID : 'main_data');
    db.collection('music_classes').doc(targetUid).set({ published_exam_ranking: dataToSave }, { merge: true }).catch(e => console.log(e));
};

// =========================================================================
// 🟢 HIDE EXAM FROM PORTAL (INSTANT OFFLINE QUEUE)
// =========================================================================
window.hideExamRankingsFromPortal = function() {
    
    // ১. লোকাল মেমোরি আপডেট
    if (typeof globalData !== 'undefined') {
        delete window.globalData.published_exam_ranking;
    }

    // ২. UI রিফ্রেশ এবং সাকসেস মেসেজ
    const currentExam = document.getElementById('exam-rank-select').value;
    if(currentExam) window.renderExamRankingList(currentExam);
    window.showFastToast('Hidden from Portals successfully!');

    // ৩. 🟢 সরাসরি ফায়ারবেসে কমান্ড (কোনো Delay ছাড়া)
    const targetUid = firebase.auth().currentUser ? firebase.auth().currentUser.uid : (typeof DOC_ID !== 'undefined' ? DOC_ID : 'main_data');
    db.collection('music_classes').doc(targetUid).update({
        published_exam_ranking: firebase.firestore.FieldValue.delete()
    }).catch(e => {
        db.collection('music_classes').doc(targetUid).set({ published_exam_ranking: null }, { merge: true }).catch(err => console.log(err));
    });
};

// =========================================================================
// 🟢 DELETE ENTIRE EXAM (INSTANT OFFLINE QUEUE)
// =========================================================================
window.deleteEntireExam = function(examName) {
     Swal.fire({
        title: 'Delete Entire Exam?',
        html: "This will remove the exam from the system and delete ALL student results for this exam.<br><br><b>This cannot be undone!</b>",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Yes, DELETE EXAM'
    }).then((result) => {
        if (result.isConfirmed) {
            
            // ১. সাকসেস মেসেজ
            window.showFastToast('Exam Deleted Successfully!');
            
            const user = firebase.auth().currentUser;
            const targetUid = user ? user.uid : (typeof DOC_ID !== 'undefined' ? DOC_ID : 'main_data');

            // ২. লোকাল মেমোরি থেকে ডিলিট
            students.forEach(s => {
                if (s.exams !== undefined) {
                    s.exams = s.exams.filter(e => e.examName !== examName);
                }
            });

            // ৩. স্ক্রিন রিফ্রেশ
            if(typeof window.openExamRankingModal === 'function') {
                window.openExamRankingModal(); 
            }

            // ৪. 🟢 সরাসরি ফায়ারবেস অফলাইন কিউ (Queue) এ পাঠানো (কোনো setTimeout ছাড়া)
            
            // Active Exams কালেকশন থেকে ডিলিট
            db.collection('music_classes').doc(targetUid).collection('active_exams').where('title', '==', examName).get()
            .then(snap => { snap.forEach(doc => doc.ref.delete().catch(e=>console.log(e))); }).catch(e=>console.log(e));
            
            db.collection('music_classes').doc(targetUid).collection('active_exams').where('examName', '==', examName).get()
            .then(snap => { snap.forEach(doc => doc.ref.delete().catch(e=>console.log(e))); }).catch(e=>console.log(e));

            // পোর্টাল থেকে হাইড
            db.collection('music_classes').doc(targetUid).update({
                published_exam_ranking: firebase.firestore.FieldValue.delete()
            }).catch(e=>console.log(e));

            // স্টুডেন্ট প্রোফাইল আপডেট
            let batch = db.batch();
            let count = 0;
            students.forEach(s => {
                if (s.exams !== undefined) {
                    const studentRef = db.collection('music_classes').doc(targetUid).collection('students').doc(String(s.id));
                    batch.set(studentRef, { exams: s.exams }, { merge: true });
                    count++;
                    if(count === 400) {
                        batch.commit().catch(e=>console.log(e));
                        batch = db.batch();
                        count = 0;
                    }
                }
            });
            if(count > 0) {
                batch.commit().catch(e=>console.log(e));
            }
        }
    });
};

window.deleteStudentExamResult = async function(studentId, examName) {
    Swal.fire({
        title: 'Delete Result?',
        text: "The student will be able to take this exam again.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, delete it'
    }).then(async (result) => {
        if (result.isConfirmed) {
            const student = students.find(s => s.id === studentId);
            if(student && student.exams) {
                student.exams = student.exams.filter(e => e.examName !== examName);
                const user = firebase.auth().currentUser;
                const targetUid = user ? user.uid : DOC_ID;
                try {
                    await db.collection('music_classes').doc(targetUid).collection('students').doc(String(studentId)).update({ exams: student.exams });
                    window.renderExamRankingList(examName); 
                    Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Result deleted', showConfirmButton: false, timer: 1500});
                } catch(e) { Swal.fire('Error', 'Failed to delete result.', 'error'); }
            }
        }
    });
};



// =========================================================================
// 🟢 GENERATE BEAUTIFUL EXAM CERTIFICATE PDF (Text Wrapping & Layout Fix)
// =========================================================================
window.generateExamCertificate = async function(studentId, rank, examName, score, total, percentage) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    // SweetAlert Loading
    Swal.fire({
        title: 'Generating Certificate...',
        text: 'Please wait',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    setTimeout(async () => {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // 🟢 ১. সুন্দর ডাবল বর্ডার (Beautiful Double Borders)
            const margin = 15;
            doc.setDrawColor(16, 185, 129); // Primary Green Color
            doc.setLineWidth(3);
            doc.rect(margin, margin, pageWidth - (margin * 2), pageHeight - (margin * 2)); // Outer thick border
            
            doc.setDrawColor(6, 78, 59); // Dark Green
            doc.setLineWidth(0.5);
            doc.rect(margin + 4, margin + 4, pageWidth - (margin * 2) - 8, pageHeight - (margin * 2) - 8); // Inner thin border

            let y = margin + 18;

            // 🟢 ২. ইনস্টিটিউটের নাম (TEXT WRAPPING FIX)
            // এতে নাম বড় হলে বর্ডারের বাইরে যাবে না, অটোমেটিক দ্বিতীয় লাইনে চলে আসবে
            const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : "GUITAR, BASS GUITAR, PIANO, KEYBOARD, VIOLIN, MANDOLIN CLASSES";
            doc.setFontSize(18);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(6, 78, 59); 
            
            const maxTextWidth = pageWidth - (margin * 2) - 20; // বর্ডার থেকে দূরে রাখার জন্য
            const titleLines = doc.splitTextToSize(instName.toUpperCase(), maxTextWidth);
            doc.text(titleLines, pageWidth / 2, y, { align: 'center' });
            
            // লাইন কটি হলো তার ওপর ভিত্তি করে Y পজিশন বাড়ানো হলো
            y += (titleLines.length * 8) + 6;

            // 🟢 ৩. লোগো এবং জলছাপ (Logo & Watermark)
            if (typeof instituteLogo !== 'undefined' && instituteLogo) {
                const logoSize = 25;
                doc.addImage(instituteLogo, 'JPEG', (pageWidth / 2) - (logoSize / 2), y, logoSize, logoSize);
                
                // ব্যাকগ্রাউন্ডে বড় হালকা জলছাপ (Watermark)
                doc.saveGraphicsState();
                doc.setGState(new doc.GState({ opacity: 0.05 }));
                doc.addImage(instituteLogo, 'JPEG', (pageWidth / 2) - 60, (pageHeight / 2) - 50, 120, 120);
                doc.restoreGraphicsState();
                
                y += logoSize + 12;
            }

            // 🟢 ৪. সার্টিফিকেটের হেডিং
            doc.setFontSize(30);
            doc.setTextColor(15, 23, 42); // Dark Slate
            doc.text("CERTIFICATE OF EXCELLENCE", pageWidth / 2, y, { align: 'center' });
            y += 12;

            doc.setFontSize(14);
            doc.setFont("helvetica", "italic");
            doc.setTextColor(100, 116, 139);
            doc.text("This certificate is proudly presented to", pageWidth / 2, y, { align: 'center' });
            y += 15;

            // 🟢 ৫. স্টুডেন্টের ছবি
            if (student.photo) {
                const photoSize = 35;
                doc.addImage(student.photo, 'JPEG', (pageWidth / 2) - (photoSize / 2), y, photoSize, photoSize);
                doc.setDrawColor(203, 213, 225);
                doc.setLineWidth(1);
                doc.rect((pageWidth / 2) - (photoSize / 2), y, photoSize, photoSize); // ছবির বর্ডার
                y += photoSize + 15;
            } else {
                y += 10;
            }

            // 🟢 ৬. স্টুডেন্টের নাম
            doc.setFontSize(32);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(0, 0, 0);
            doc.text(student.name, pageWidth / 2, y, { align: 'center' });
            y += 14;

            // 🟢 ৭. এক্সামের ডিটেইলস
            doc.setFontSize(14);
            doc.setFont("helvetica", "normal");
            doc.setTextColor(71, 85, 105);
            doc.text("For outstanding performance in the Exam:", pageWidth / 2, y, { align: 'center' });
            y += 10;
            
            doc.setFontSize(22);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(16, 185, 129); // Greenish
            doc.text(`"${examName}"`, pageWidth / 2, y, { align: 'center' });
            y += 14;

            doc.setFontSize(15);
            doc.setFont("helvetica", "normal");
            doc.setTextColor(15, 23, 42);
            doc.text(`Securing Rank #${rank} with a score of ${score}/${total} (${percentage}%)`, pageWidth / 2, y, { align: 'center' });

            // 🟢 ৮. নিচের সিগনেচার ও তারিখ (Footer)
            const footerY = pageHeight - margin - 20;
            
            doc.setFontSize(12);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(0, 0, 0);
            doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, margin + 25, footerY + 5);

            if (typeof authorizedSignature !== 'undefined' && authorizedSignature) {
                doc.addImage(authorizedSignature, 'PNG', pageWidth - margin - 75, footerY - 18, 45, 18);
            }
            
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.5);
            doc.line(pageWidth - margin - 80, footerY + 2, pageWidth - margin - 20, footerY + 2);
            
            doc.setFontSize(11);
            doc.setFont("helvetica", "normal");
            doc.text("Authorized Signature", pageWidth - margin - 50, footerY + 8, { align: 'center' });

            // 🟢 ৯. পিডিএফ সেভ ও শেয়ার
            const cleanExamName = examName.replace(/[^a-zA-Z0-9]/g, '_');
            const fileName = `Certificate_${student.name.replace(/\s+/g, '_')}_${cleanExamName}.pdf`;
            
            Swal.close(); // Close loading

            if (navigator.canShare && navigator.share) {
                const pdfBlob = doc.output('blob');
                const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
                if (navigator.canShare({ files: [file] })) {
                    try {
                        await navigator.share({ files: [file], title: 'Exam Certificate', text: `Certificate of Excellence for ${student.name}` });
                    } catch (err) {
                        doc.save(fileName);
                    }
                } else {
                    doc.save(fileName);
                }
            } else {
                doc.save(fileName);
            }
            
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'Could not generate certificate', 'error');
        }
    }, 500);
};

window.shareExamCertWA = async function() {
    const doc = window.tempExamCertDoc; const fileName = window.tempExamCertFileName;
    const msg = window.tempExamCertMsg; const phone = window.tempExamCertPhone;
    const pdfBlob = doc.output('blob'); const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
    Swal.close();
    
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { 
            await navigator.share({ 
                files: [file], 
                title: 'Exam Certificate', 
                text: msg 
            }); 
        } 
        catch(e) { 
            if (e.name !== 'AbortError') {
                doc.save(fileName); 
                if(phone) window.confirmAndSendMsg('wa', `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, msg);
            }
        }
    } else {
        doc.save(fileName); 
        if(phone) window.confirmAndSendMsg('wa', `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, msg);
    }
};

window.downloadExamCertOnly = function() {
    window.tempExamCertDoc.save(window.tempExamCertFileName);
    Swal.close();
};

// 🟢 FINAL: Send Exam Achievement Message (WhatsApp / SMS) with Confirmation
window.sendExamRankMsg = function(type, studentId, rank, examName, score, total) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    // ১. ফোন নম্বর চেক এবং ঠিক করা
    let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
    if (!cleanPhone) {
        Swal.fire('Error', 'No phone number found for this student!', 'error');
        return;
    }
    if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;

    // ২. মেসেজ টেমপ্লেট তৈরি
    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const msgBody = `🏆 Congratulations ${student.name}!\n\nYou have secured Rank #${rank} in the "${examName}" exam.\nScore: ${score}/${total}\n\nKeep up the great work! 🎸🎹\n\nRegards,\nSrikanta Banerjee\n(${instName})`;

    // ... ওপরের msgBody তৈরির কোড ঠিক থাকবে ...

    // 🟢 মাস্টার ফাংশন কল করা হলো
    window.choosePhoneAndSend(student, type, msgBody);
};


// 🟢 NEW: Generate Exam Certificate PDF
window.generateExamCertificate = async function(studentId, rank, examName, score, total, percentage) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Swal.fire('Error', 'PDF Library is loading. Try again in a few seconds.', 'warning');
        return;
    }

    Swal.fire({ title: 'Generating Certificate...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const width = doc.internal.pageSize.getWidth();
        const height = doc.internal.pageSize.getHeight();
        const now = new Date();
        
        // 🟢 Background and Border
        doc.setFillColor(255, 255, 255);
        doc.rect(0, 0, width, height, 'F');
        
        if (typeof instituteLogo !== 'undefined' && instituteLogo) {
            doc.saveGraphicsState();
            doc.setGState(new doc.GState({ opacity: 0.05 })); 
            doc.addImage(instituteLogo, 'JPEG', (width / 2) - 60, (height / 2) - 60, 120, 120);
            doc.restoreGraphicsState();
        }

        // Exam Certificate Border (Greenish Theme)
        doc.setDrawColor(16, 185, 129); doc.setLineWidth(4); doc.rect(8, 8, width - 16, height - 16);
        doc.setDrawColor(30, 41, 59); doc.setLineWidth(0.5); doc.rect(11, 11, width - 22, height - 22);

        let y = 22; 
        
        // 🟢 Institute Name (Text Wrapping Fix)
        doc.setFont("helvetica", "bold"); 
        doc.setFontSize(18); // লেখা যাতে বর্ডারে ভালো ফিট হয় তাই সাইজ একটু কমানো হলো
        doc.setTextColor(5, 150, 105); 
        const instName = (typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes').toUpperCase();
        
        // বর্ডারের ভেতরে রাখার জন্য টেক্সটকে ভেঙে একাধিক লাইনে করার কোড
        const maxTextWidth = width - 45; // বর্ডারের ভেতর নিরাপদ জায়গা (Margin)
        const titleLines = doc.splitTextToSize(instName, maxTextWidth);
        doc.text(titleLines, width/2, y, { align: "center" });
        
        y += (titleLines.length * 8) + 2; // লাইন সংখ্যা অনুযায়ী Y পজিশন নিজে থেকেই বাড়বে 
        
        if (typeof instituteLogo !== 'undefined' && instituteLogo) {
            try { doc.addImage(instituteLogo, 'JPEG', width/2 - 10, y, 20, 20); y += 30; } catch(err) { y += 15; }
        } else { y += 15; }

        // 🟢 Certificate Title
        doc.setFontSize(24); doc.setTextColor(15, 23, 42);
        doc.text("CERTIFICATE OF EXCELLENCE", width/2, y, { align: "center" });
        
        y += 12; 
        doc.setFontSize(14); doc.setFont("helvetica", "italic"); doc.setTextColor(71, 85, 105);
        doc.text("This certificate is proudly presented to", width/2, y, { align: "center" });

        y += 10; 
        
        // 🟢 Student Photo
        if(student.photo) {
            try {
                doc.addImage(student.photo, 'JPEG', width/2 - 15, y, 30, 30);
                doc.setDrawColor(16, 185, 129); doc.setLineWidth(1); doc.rect(width/2 - 15, y, 30, 30); 
                y += 42; 
            } catch(e) { y += 15; }
        } else { y += 15; }

        // 🟢 Student Name
        doc.setFontSize(28); doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "bold");
        doc.text(student.name, width/2, y, { align: "center" });

        y += 12; 
        
        // 🟢 Exam Details
        doc.setFontSize(14); doc.setTextColor(51, 65, 85); doc.setFont("helvetica", "normal");
        doc.text(`For outstanding performance in the Exam:`, width/2, y, { align: "center" });
        
        y += 8;
        doc.setFontSize(18); doc.setTextColor(5, 150, 105); doc.setFont("helvetica", "bold");
        doc.text(`"${examName}"`, width/2, y, { align: "center" });

        y += 10;
        doc.setFontSize(14); doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "normal");
        doc.text(`Securing Rank #${rank} with a score of ${score}/${total} (${percentage}%)`, width/2, y, { align: "center" });

        // 🟢 Footer (Date & Signature)
        const footerY = height - 25; 
        doc.setFontSize(11); doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "normal");
        doc.text(`Date: ${now.toLocaleDateString('en-IN')}`, 30, footerY);
        
        if (typeof authorizedSignature !== 'undefined' && authorizedSignature) {
            try { doc.addImage(authorizedSignature, 'PNG', width - 80, footerY - 15, 40, 15); } catch(err) {}
        }
        doc.setDrawColor(0); doc.setLineWidth(0.4); doc.line(width - 90, footerY + 1, width - 30, footerY + 1);
        doc.text("Authorized Signature", width - 60, footerY + 6, { align: "center" });

        // 🟢 Save Variables for Direct WhatsApp Sharing
        const fileName = `Exam_Certificate_${student.name.replace(/\s+/g, '_')}.pdf`;
        window.tempExamCertDoc = doc; 
        window.tempExamCertFileName = fileName;
        
        let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
        if(cleanPhone.length === 10) cleanPhone = '91' + cleanPhone; 
        window.tempExamCertPhone = cleanPhone;
        
        window.tempExamCertMsg = `🏆 Congratulations ${student.name}!\n\nHere is your Exam Certificate for *${examName}*.\nRank: #${rank}\nScore: ${score}/${total} (${percentage}%)\n\nKeep up the great work! 🎸🎹\n\nRegards,\nSrikanta Banerjee`;

        Swal.close();
        setTimeout(() => {
            Swal.fire({
                title: 'Certificate Ready!', 
                icon: 'success',
                html: `
                <div style="display:flex; flex-direction:column; gap:10px; margin-top:15px;">
                    <button onclick="window.shareExamCertWA()" style="background:#25D366; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:14px; display:flex; align-items:center; justify-content:center; gap:8px;"><i class="fab fa-whatsapp" style="font-size:18px;"></i> Direct Share to WhatsApp</button>
                    
                    <button onclick="window.downloadExamCertOnly()" style="background:#3b82f6; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:14px; display:flex; align-items:center; justify-content:center; gap:8px;"><i class="fas fa-download"></i> Download PDF Only</button>
                </div>`,
                showCloseButton: true, 
                showConfirmButton: false, 
                allowOutsideClick: false
            });
        }, 100);

    } catch (error) {
        console.error("Certificate Error: ", error);
        Swal.fire('Error', 'Failed to generate Certificate.', 'error');
    }
};

// 🟢 NEW: Direct Share logic for WhatsApp
window.shareExamCertWA = async function() {
    const doc = window.tempExamCertDoc; 
    const fileName = window.tempExamCertFileName;
    const msg = window.tempExamCertMsg; 
    const phone = window.tempExamCertPhone;
    
    const pdfBlob = doc.output('blob'); 
    const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
    
    Swal.close();

    // মোবাইল ব্রাউজারে ডিরেক্ট শেয়ার করার জন্য
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { 
            await navigator.share({ 
                files: [file], 
                title: 'Exam Certificate', 
                text: msg 
            }); 
        } catch(e) { 
            console.log("Sharing cancelled or failed");
        }
    } else {
        // কম্পিউটার বা ল্যাপটপের জন্য (কারণ পিসিতে ডিরেক্ট পিডিএফ সেন্ড সাপোর্ট করে না)
        Swal.fire({
            title: 'PC/Desktop Detected',
            text: 'Direct file sharing is only supported on Mobiles. The PDF will be downloaded now. Please attach it manually in WhatsApp Web.',
            icon: 'info',
            confirmButtonText: 'Download & Open WA'
        }).then(() => {
            doc.save(fileName); 
            if(phone) window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
        });
    }
};

// 🟢 NEW: Only Download Function
window.downloadExamCertOnly = function() {
    window.tempExamCertDoc.save(window.tempExamCertFileName);
    Swal.close();
};

// =========================================================================
// 🟢 GENERATE DETAILED MARKSHEET PDF (With Photo, Logo, Watermark & Signature)
// =========================================================================
window.generateMarksheetPDF = async function(studentId, examName) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;
    
    const res = student.exams.find(e => e.examName === examName);
    if (!res) {
        Swal.fire('Error', 'Result data not found!', 'error');
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Swal.fire('Error', 'PDF Library is loading. Try again.', 'warning');
        return;
    }

    Swal.fire({ title: 'Generating Marksheet...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

    setTimeout(() => {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            let y = 15;

            // 🟢 ফাংশন: ব্যাকগ্রাউন্ডে জলছাপ (Watermark) দেওয়া
            const addWatermark = () => {
                if (typeof instituteLogo !== 'undefined' && instituteLogo) {
                    doc.saveGraphicsState();
                    doc.setGState(new doc.GState({ opacity: 0.08 })); // হালকা অপাসিটি
                    const imgDim = 140;
                    doc.addImage(instituteLogo, 'JPEG', (pageWidth - imgDim) / 2, (pageHeight - imgDim) / 2, imgDim, imgDim);
                    doc.restoreGraphicsState();
                }
            };

            // প্রথম পেজে জলছাপ দেওয়া হলো
            addWatermark();

            // 🟢 Header (Institution Logo)
            if (typeof instituteLogo !== 'undefined' && instituteLogo) {
                try {
                    doc.addImage(instituteLogo, 'JPEG', (pageWidth / 2) - 12, y, 24, 24);
                    y += 28;
                } catch(e) {}
            } else {
                y += 5;
            }

            // 🟢 Header (Institute Name & Marksheet Title)
            doc.setFontSize(18); doc.setTextColor(5, 150, 105); doc.setFont("helvetica", "bold");
            const instName = (typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes').toUpperCase();
            const instLines = doc.splitTextToSize(instName, pageWidth - 30);
            doc.text(instLines, pageWidth / 2, y, { align: 'center' });
            y += (instLines.length * 7) + 3;

            doc.setFontSize(22); doc.setTextColor(15, 23, 42);
            doc.text("EXAM MARKSHEET", pageWidth / 2, y, { align: 'center' });
            y += 10;
            
            // 🟢 Student & Exam Details Box
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.5);
            doc.rect(15, y, pageWidth - 30, 32, 'FD'); // বক্স একটু চওড়া করা হলো
            
            // 🟢 Student Photo (বক্সের বাঁ দিকে)
            if (student.photo) {
                try {
                    doc.addImage(student.photo, 'JPEG', 20, y + 4, 24, 24);
                    doc.setDrawColor(16, 185, 129); doc.setLineWidth(0.5);
                    doc.rect(20, y + 4, 24, 24);
                } catch(e) {}
            } else {
                doc.setFillColor(226, 232, 240);
                doc.rect(20, y + 4, 24, 24, 'F');
                doc.setFontSize(8); doc.setTextColor(100);
                doc.text("No Photo", 32, y + 16, {align:'center'});
            }

            // 🟢 Student Info (বক্সের মাঝে)
            doc.setFontSize(11); doc.setTextColor(71, 85, 105); doc.setFont("helvetica", "bold");
            doc.text(`Student Name: ${student.name}`, 50, y + 10);
            doc.text(`Subject: ${res.subject || 'Music'}`, 50, y + 17);
            const truncatedExamName = res.examName.length > 30 ? res.examName.substring(0,30) + '...' : res.examName;
            doc.text(`Exam Name: ${truncatedExamName}`, 50, y + 24);
            
            // 🟢 Score & Percentage (বক্সের ডান দিকে)
            doc.setTextColor(15, 23, 42);
            doc.text(`Score: ${res.obtainedMarks}/${res.totalMarks}`, pageWidth - 20, y + 14, { align: 'right' });
            doc.setTextColor(res.percentage >= 40 ? 16 : 239, res.percentage >= 40 ? 185 : 68, res.percentage >= 40 ? 129 : 68);
            doc.text(`Percentage: ${res.percentage}%`, pageWidth - 20, y + 22, { align: 'right' });
            
            y += 45;

            doc.setFontSize(14); doc.setTextColor(15, 23, 42); doc.setFont("helvetica", "bold");
            doc.text("Detailed Question & Answer Analysis", 15, y);
            y += 6;
            doc.setDrawColor(203, 213, 225);
            doc.line(15, y, pageWidth - 15, y);
            y += 8;

            // 🟢 Questions Loop (উত্তরসহ বিশ্লেষণ)
            if (res.detailedLog && res.detailedLog.length > 0) {
                res.detailedLog.forEach((log, idx) => {
                    if (y > pageHeight - 50) { // পেজ শেষ হলে নতুন পেজ নেবে এবং জলছাপ দেবে
                        doc.addPage(); 
                        addWatermark(); // নতুন পেজেও জলছাপ
                        y = 20; 
                    }
                    
                    // Question Text
                    doc.setFontSize(11); doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "bold");
                    const qText = `Q${idx + 1}. ${log.qText}`;
                    const qLines = doc.splitTextToSize(qText, pageWidth - 30);
                    doc.text(qLines, 15, y);
                    y += (qLines.length * 6);

                    doc.setFontSize(10); doc.setFont("helvetica", "normal");
                    
                    // Student Answer
                    let studentAnsTxt = log.selected ? `${log.selected}. ${log.options[log.selected]}` : 'Not Answered / Time Up';
                    
                    if (log.isCorrect) {
                        doc.setTextColor(16, 185, 129); // Green Correct
                        doc.text(`Your Answer: ${studentAnsTxt} (Correct ✅)`, 20, y);
                        y += 8;
                    } else {
                        doc.setTextColor(239, 68, 68); // Red Wrong
                        doc.text(`Your Answer: ${studentAnsTxt} (Wrong ❌)`, 20, y);
                        y += 6;
                        
                        // Show Correct Answer below if wrong
                        doc.setTextColor(16, 185, 129); // Green Correct Answer
                        let correctAnsTxt = log.correct ? `${log.correct}. ${log.options[log.correct]}` : 'N/A';
                        doc.text(`Correct Answer: ${correctAnsTxt}`, 20, y);
                        y += 8;
                    }
                    
                    doc.setDrawColor(241, 245, 249); // Very light gray separator line
                    doc.line(15, y - 2, pageWidth - 15, y - 2);
                    y += 4; // Gap for next question
                });
            } else {
                doc.setFontSize(11); doc.setTextColor(239, 68, 68);
                doc.text("Detailed Question-Answer log is not available for this older exam.", pageWidth / 2, y, { align: 'center' });
                y += 10;
            }

            // 🟢 Footer (Date at Left & Signature at Right)
            const footerY = pageHeight - 30; 
            
            // Left Side: Exam Date
            doc.setFontSize(11); doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "bold");
            const examDate = res.date ? new Date(res.date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
            doc.text(`Exam Date: ${examDate}`, 20, footerY + 17);
            
            // Right Side: Authorized Signature
            if (typeof authorizedSignature !== 'undefined' && authorizedSignature) {
                try { doc.addImage(authorizedSignature, 'PNG', pageWidth - 60, footerY - 5, 40, 15); } catch(err) {}
            }
            doc.setDrawColor(0); doc.setLineWidth(0.4); 
            doc.line(pageWidth - 65, footerY + 12, pageWidth - 15, footerY + 12);
            doc.setFontSize(10); doc.setFont("helvetica", "bold");
            doc.text("Authorized Signature", pageWidth - 40, footerY + 17, { align: "center" });

            // 🟢 WhatsApp Sharing Setup
            const cleanExamName = examName.replace(/[^a-zA-Z0-9]/g, '_');
            const fileName = `Marksheet_${student.name.replace(/\s+/g, '_')}_${cleanExamName}.pdf`;
            
            window.tempExamCertDoc = doc; 
            window.tempExamCertFileName = fileName;
            
            let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
            if(cleanPhone.length === 10) cleanPhone = '91' + cleanPhone; 
            window.tempExamCertPhone = cleanPhone;
            
            window.tempExamCertMsg = `Hello ${student.name},\n\nHere is your detailed Marksheet for the *${examName}*.\n*Score:* ${res.obtainedMarks}/${res.totalMarks} (${res.percentage}%)\n\nPlease check the attached PDF to see your correct and incorrect answers.\n\nKeep practicing! 🎸🎹\n\nRegards,\nSrikanta Banerjee`;

            Swal.close();
            setTimeout(() => {
                Swal.fire({
                    title: 'Marksheet Ready!', 
                    icon: 'success',
                    html: `
                    <div style="display:flex; flex-direction:column; gap:10px; margin-top:15px;">
                        <button onclick="window.shareExamCertWA()" style="background:#25D366; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:14px; display:flex; align-items:center; justify-content:center; gap:8px;"><i class="fab fa-whatsapp" style="font-size:18px;"></i> Direct Share to WhatsApp</button>
                        <button onclick="window.downloadExamCertOnly()" style="background:#3b82f6; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:14px; display:flex; align-items:center; justify-content:center; gap:8px;"><i class="fas fa-download"></i> Download PDF Only</button>
                    </div>`,
                    showCloseButton: true, showConfirmButton: false, allowOutsideClick: false
                });
            }, 100);

        } catch(error) {
            console.error(error);
            Swal.fire('Error', 'Failed to generate Marksheet PDF.', 'error');
        }
    }, 500);
};
// 🟢 FIX: Ensure Dropdown Modal Opens Properly
window.openCustomDaySelector = function() {
    const modal = document.getElementById('customDaySelectorModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.style.zIndex = '999999'; // সবার উপরে দেখানোর জন্য
    } else {
        console.error("Custom Day Selector Modal not found in HTML!");
    }
};

// ৮. 🟢 Mark Reminder Done (Dashboard Fix)
window.markReminderDone = function(id) {
    reminders = reminders.filter(r => String(r.id) !== String(id));
    
    // 🟢 রিয়েল টাইমে ড্যাশবোর্ড থেকে হাইড করা
    const reminderCard = document.getElementById(`dashboard-reminder-${id}`);
    if (reminderCard) {
        reminderCard.style.display = 'none';
    }

    if(typeof window.renderDashboard === 'function') window.renderDashboard();
    renderReminders();

    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Task Completed! ✅',
        showConfirmButton: false,
        timer: 2000,
        background: '#ecfdf5',
        color: '#059669'
    });

    if(typeof window.saveData === 'function') window.saveData().catch(e => console.log(e));
};
// ==========================================
// 🟢 INQUIRY & FOLLOW-UP LOGIC (SUPER FAST & BACKGROUND SYNC)
// ==========================================

window.inquiries = [];

// 🟢 ১. ইমেইল চেক করার ফাংশন
window.getAdminEmail = function() {
    if (typeof firebase !== 'undefined' && firebase.auth().currentUser) {
        return firebase.auth().currentUser.email;
    }
    return localStorage.getItem('managerEmail'); 
};

// 🟢 ২. Firebase থেকে ডেটা লোড করা (চুপচাপ ব্যাকগ্রাউন্ডে)
window.fetchInquiries = async function() {
    const email = window.getAdminEmail();
    if (!email) return; 

    try {
        const docRef = firebase.firestore()
                        .collection('music_classes')
                        .doc(email)
                        .collection('inquiries')
                        .doc('all_inquiries'); 
                        
        const snapshot = await docRef.get();
        if (snapshot.exists) {
            window.inquiries = snapshot.data().list || [];
        } else {
            window.inquiries = [];
        }
        
        window.renderInquiries(); // ডেটা এলে স্ক্রিন আপডেট হবে
        
        const inqDateInput = document.getElementById('inqDate');
        if(inqDateInput && !inqDateInput.value) {
            inqDateInput.value = new Date().toISOString().split('T')[0];
        }
    } catch (error) {
        console.error("Firebase Load Error:", error);
    }
};

// 🟢 অ্যাপ চালু বা লগইন হওয়ার সাথে সাথে ডেটা লোড করার ট্রিগার
if (typeof firebase !== 'undefined' && firebase.auth) {
    firebase.auth().onAuthStateChanged((user) => {
        if (user) { setTimeout(window.fetchInquiries, 1000); }
    });
} else {
    setTimeout(window.fetchInquiries, 2000);
}

// 🟢 ৩. Firebase এ সরাসরি সেভ করার ব্যাকগ্রাউন্ড ফাংশন
window.saveInquiriesToFB = async function() {
    const email = window.getAdminEmail();
    if (!email) return;
    try {
        await firebase.firestore()
                .collection('music_classes')
                .doc(email)
                .collection('inquiries')
                .doc('all_inquiries')
                .set({ list: window.inquiries });
    } catch (error) {
        console.error("Firebase Background Save Error:", error);
    }
};

// 🟢 Inquiry Add (Thank You) এবং History (Follow-up) মেসেজ পাঠানোর ফাংশন
window.sendInquiryMsg = function(id, type, mode = 'followup') {
    const inq = (window.inquiries || []).find(i => String(i.id) === String(id));
    if (!inq || !inq.phone) {
        Swal.fire('Error', 'Phone number not found!', 'error');
        return;
    }

    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const myName = typeof MY_NAME !== 'undefined' ? MY_NAME : 'Srikanta Banerjee';
    const greetingName = (inq.name && inq.name !== 'Unknown') ? ` ${inq.name}` : '';
    const isWA = (type === 'wa');

    const classText = inq.className
        ? ` for the ${isWA ? '*' + inq.className + '*' : inq.className} class`
        : '';

    const joinDateText = inq.joiningDate
        ? ` Your expected joining date is ${new Date(inq.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`
        : '';

    let msgBody = '';

    if (mode === 'initial') {
        // 🟢 নতুন Inquiry Add করার সময়কার মেসেজ
        msgBody = `Hello${greetingName},\n\nThank you for showing interest in our Music Classes${classText}.${joinDateText} Let me know when you are ready to join or if you have any questions.\n\nRegards,\n${myName}\n(${instName})`;
    } else {
        // 🟢 Inquiry History থেকে পাঠানোর Follow-up মেসেজ
        msgBody = `Hello${greetingName},\n\nThis is a gentle follow-up regarding your recent inquiry${classText} at our Music Classes.${joinDateText} Please let us know when you would like to start your classes or if you need any further details.\n\nRegards,\n${myName}\n(${instName})`;
    }

    window.choosePhoneAndSend({ phone: inq.phone }, type, msgBody);
};
// 🟢 ৪. নতুন ইনকোয়ারি অ্যাড বা আপডেট করা (SUPER FAST)
window.addInquiry = function() {
    const editId = document.getElementById('editInqId').value;
    const name = document.getElementById('inqName').value.trim();
    const phone = document.getElementById('inqPhone').value.trim();
    const inqClass = document.getElementById('inqClass').value; 
    const inqDate = document.getElementById('inqDate').value; 
    const joinDate = document.getElementById('inqJoinDate').value; 
    const address = document.getElementById('inqAddress').value.trim();
    const note = document.getElementById('inqNote').value.trim();

    if (!phone) {
        Swal.fire({toast: true, position: 'top', icon: 'error', title: 'Phone is mandatory!', showConfirmButton: false, timer: 2000});
        return;
    }

    const inqData = {
        name: name || 'Unknown',
        phone: phone,
        className: inqClass,
        inquiryDate: inqDate || new Date().toISOString().split('T')[0],
        joiningDate: joinDate,
        address: address,
        note: note,
        date: new Date().toISOString().split('T')[0],
        followUpCompleted: false
    };

    if (!Array.isArray(window.inquiries)) window.inquiries = [];

    if (editId) {
        const index = window.inquiries.findIndex(i => String(i.id) === String(editId));
        if (index > -1) {
            inqData.id = editId;
            inqData.followUpCompleted = window.inquiries[index].followUpCompleted || false;
            window.inquiries[index] = inqData;
        }
        Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Updated Successfully!', showConfirmButton: false, timer: 1500});
    } else {
        inqData.id = Date.now().toString();
        window.inquiries.unshift(inqData);

        Swal.fire({
            title: 'Inquiry Saved!',
            html: `
                <p style="font-size:14px; color:var(--text-muted); margin-bottom:15px;">Send Inquiry message to <b>${inqData.name}</b> via:</p>
                <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                    <button onclick="window.sendInquiryMsg('${inqData.id}', 'wa', 'initial')" style="flex:1; background:#25D366; color:white; border:none; padding:12px 15px; border-radius:8px; font-weight:bold; font-size:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                        <i class="fab fa-whatsapp" style="font-size:16px;"></i> WhatsApp
                    </button>
                    <button onclick="window.sendInquiryMsg('${inqData.id}', 'sms', 'initial')" style="flex:1; background:#0ea5e9; color:white; border:none; padding:12px 15px; border-radius:8px; font-weight:bold; font-size:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                        <i class="fas fa-sms"></i> SMS
                    </button>
                </div>
            `,
            icon: 'success',
            showConfirmButton: true,
            confirmButtonText: 'Close',
            confirmButtonColor: '#ef4444',
            allowOutsideClick: false
        });
    }

    // ⚡ চোখের পলকে স্ক্রিন আপডেট
    window.renderInquiries();
    window.cancelInquiryEdit();
    
    // ⚡ ব্যাকগ্রাউন্ডে ফায়ারবেসে সেভ হবে, কোনো লোডিং স্ক্রিন আসবে না
    window.saveInquiriesToFB(); 
};

// 🟢 ৫. ফলোআপ কমপ্লিট করা (SUPER FAST)
window.markInquiryFollowUpComplete = function(id) {
    if (!Array.isArray(window.inquiries)) return;
    const index = window.inquiries.findIndex(i => String(i.id) === String(id));
    if (index > -1) {
        window.inquiries[index].followUpCompleted = true; 
        
        // ⚡ চোখের পলকে স্ক্রিন আপডেট
        window.renderInquiries();
        Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Follow-up Done!', showConfirmButton: false, timer: 1500});
        
        // ⚡ ব্যাকগ্রাউন্ডে সেভ
        window.saveInquiriesToFB(); 
    }
};

// 🟢 ৬. ডিলিট করা (SUPER FAST)
window.deleteInquiry = function(id) {
    Swal.fire({
        title: 'Delete Inquiry?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, Delete'
    }).then((result) => {
        if(result.isConfirmed) {
            window.inquiries = window.inquiries.filter(i => String(i.id) !== String(id));
            
            // ⚡ চোখের পলকে স্ক্রিন আপডেট
            window.renderInquiries();
            Swal.fire({toast: true, position: 'top-end', icon: 'success', title: 'Deleted!', showConfirmButton: false, timer: 1500});
            
            // ⚡ ব্যাকগ্রাউন্ডে সেভ
            window.saveInquiriesToFB(); 
        }
    });
};

window.editInquiry = function(id) {
    if (!Array.isArray(window.inquiries)) return;
    const inq = window.inquiries.find(i => String(i.id) === String(id));
    if(!inq) return;

    document.getElementById('editInqId').value = inq.id;
    document.getElementById('inqName').value = inq.name === 'Unknown' ? '' : inq.name;
    document.getElementById('inqPhone').value = inq.phone;
    document.getElementById('inqClass').value = inq.className || '';
    document.getElementById('inqDate').value = inq.inquiryDate || inq.date || new Date().toISOString().split('T')[0];
    document.getElementById('inqJoinDate').value = inq.joiningDate || '';
    document.getElementById('inqAddress').value = inq.address || '';
    document.getElementById('inqNote').value = inq.note || '';

    const saveBtn = document.getElementById('inqSaveBtn');
    if(saveBtn){
        saveBtn.innerHTML = '<i class="fas fa-save"></i> Update Inquiry';
        saveBtn.style.background = '#10b981'; 
    }
    document.getElementById('inqCancelBtn').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.cancelInquiryEdit = function() {
    document.getElementById('editInqId').value = '';
    document.getElementById('inqName').value = '';
    document.getElementById('inqPhone').value = '';
    document.getElementById('inqClass').value = '';
    document.getElementById('inqDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('inqJoinDate').value = '';
    document.getElementById('inqAddress').value = '';
    document.getElementById('inqNote').value = '';

    const saveBtn = document.getElementById('inqSaveBtn');
    if(saveBtn){
        saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Inquiry';
        saveBtn.style.background = '#f59e0b'; 
    }
    document.getElementById('inqCancelBtn').style.display = 'none';
};

window.renderInquiries = function() {
    const container = document.getElementById('inquiryListContainer');
    const notifArea = document.getElementById('inquiryNotificationArea');
    if(!container) return;

    // 🟢 Inquiry ট্যাবের পুরোনো Follow-up বক্স ফাঁকা রাখা হলো (এখন শুধু Dashboard-এ দেখাবে)
    if (notifArea) notifArea.innerHTML = '';

    // 🟢 Dashboard-এর অ্যালার্ট আপডেট করা হচ্ছে
    if (typeof window.renderDashboardInquiryAlert === 'function') {
        window.renderDashboardInquiryAlert();
    }

    if (!Array.isArray(window.inquiries) || window.inquiries.length === 0) {
        container.innerHTML = '<div style="text-align:center; color:var(--text-muted); font-size:12px; padding:15px; border:1px dashed var(--border-color); border-radius:8px;">No pending inquiries found.</div>';
        return;
    }

    let html = '';
    window.inquiries.forEach(inq => {
        let cleanPhone = inq.phone.replace(/[^0-9]/g, '');
        if(cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
        
        const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
        const classText = inq.className ? ` for the *${inq.className}* class` : '';
        const msg = `Hello ${inq.name !== 'Unknown' ? inq.name : ''},\n\nThank you for showing interest in our Music Classes${classText}. Let me know when you are ready to join or if you have any questions.\n\nRegards,\nSrikanta Banerjee\n(${instName})`;
        
        const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
        const smsUrl = `sms:${inq.phone}?body=${encodeURIComponent(msg)}`;
        const callUrl = `tel:${inq.phone}`;
        
        const inqDateDisplay = inq.inquiryDate ? new Date(inq.inquiryDate).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'}) : new Date(inq.date).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'});
        
        let joinDateHtml = '';
        if (inq.joiningDate) {
            const joinDateDisplay = new Date(inq.joiningDate).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'});
            const completedTag = inq.followUpCompleted ? ` <span style="color:#059669; margin-left:5px;" title="Follow-up Done"><i class="fas fa-check-circle"></i></span>` : '';
            joinDateHtml = `<div style="font-size: 11px; background: rgba(16, 185, 129, 0.1); color: #059669; padding: 2px 8px; border-radius: 4px; font-weight: bold; border: 1px solid rgba(16, 185, 129, 0.2); margin-top: 4px; display: inline-block;">Expected Join: ${joinDateDisplay}${completedTag}</div>`;
        }

        html += `
            <div style="background: var(--bg-body); border: 1px solid var(--border-color); border-left: 4px solid ${inq.followUpCompleted ? '#10b981' : '#f59e0b'}; border-radius: 10px; padding: 12px; margin-bottom: 12px; box-shadow: 0 2px 5px rgba(0,0,0,0.04);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 8px;">
                    <strong style="color: var(--text-main); font-size:16px; font-weight: 900;"><i class="fas fa-user-circle" style="color:var(--text-muted);"></i> ${inq.name}</strong>
                    <div style="text-align: right;">
                        <span style="font-size:10px; color: var(--text-muted); font-weight:600;"><i class="far fa-calendar-alt"></i> Inq: ${inqDateDisplay}</span>
                    </div>
                </div>
                
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 4px;">
                    <div style="font-size: 14px; color: var(--text-main); font-weight: bold;"><i class="fas fa-phone-alt" style="color:#10b981;"></i> ${inq.phone}</div>
                    ${inq.className ? `<div style="font-size: 11px; background: rgba(14, 165, 233, 0.1); color: #0ea5e9; padding: 2px 8px; border-radius: 4px; font-weight: bold; border: 1px solid rgba(14, 165, 233, 0.2);">${inq.className}</div>` : ''}
                </div>
                
                ${joinDateHtml}
                ${inq.address ? `<div style="font-size: 12px; color: var(--text-muted); margin-top: 6px; margin-bottom: 6px;"><i class="fas fa-map-marker-alt" style="color:#ef4444;"></i> ${inq.address}</div>` : ''}
                ${inq.note ? `<div style="font-size: 12.5px; color: #b45309; background: #fef3c7; padding: 6px 10px; border-radius: 6px; margin-top: 8px; margin-bottom: 10px; border: 1px dashed #fcd34d;"><strong>Note:</strong> ${inq.note}</div>` : ''}
                
                <div style="display:flex; gap:8px; align-items:center; border-top: 1px dashed var(--border-color); padding-top: 10px; margin-top: 10px;">
                    <button onclick="window.choosePhoneAndSend({phone: '${inq.phone}'}, 'call', '')" title="Call" style="flex:1; padding: 8px 0; display: inline-flex; align-items: center; justify-content: center; background:#059669; color:#fff; border-radius:6px; border:none; font-size:14px; box-shadow:0 2px 4px rgba(5,150,105,0.2); cursor:pointer;"><i class="fas fa-phone-alt"></i></button>
                    <button onclick="window.sendInquiryMsg('${inq.id}', 'wa', 'followup')" title="WhatsApp Follow-up" style="flex:1; padding: 8px 0; display: inline-flex; align-items: center; justify-content: center; background:#25D366; color:#fff; border-radius:6px; border:none; font-size: 16px; box-shadow:0 2px 4px rgba(37,211,102,0.2); cursor:pointer;"><i class="fab fa-whatsapp"></i></button>
                    <button onclick="window.sendInquiryMsg('${inq.id}', 'sms', 'followup')" title="SMS Follow-up" style="flex:1; padding: 8px 0; display: inline-flex; align-items: center; justify-content: center; background:#0ea5e9; color:#fff; border-radius:6px; border:none; font-size:14px; box-shadow:0 2px 4px rgba(14,165,233,0.2); cursor:pointer;"><i class="fas fa-sms"></i></button>
                    
                    <button onclick="window.editInquiry('${inq.id}')" title="Edit" style="flex:1; padding: 8px 0; display: inline-flex; align-items: center; justify-content: center; background:#f59e0b; color:#fff; border:none; border-radius:6px; font-size:14px; cursor:pointer; box-shadow:0 2px 4px rgba(245,158,11,0.2);"><i class="fas fa-edit"></i></button>
                    <button onclick="window.deleteInquiry('${inq.id}')" title="Delete" style="flex:1; padding: 8px 0; display: inline-flex; align-items: center; justify-content: center; background:#ef4444; color:#fff; border:none; border-radius:6px; font-size:14px; cursor:pointer; box-shadow:0 2px 4px rgba(239,68,68,0.2);"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
};
// 🟢 NEW: Class Reminder Date & Time Selector for WA/SMS (Fixed 'Tomorrow' Logic & Editable Time)
window.sendClassReminderWithDate = async function(type, studentId, targetDayName, scheduledTime) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    // পপআপে দেখানোর জন্য ডিফল্ট ডেট (Tomorrow)
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const defaultDateStr = tomorrow.toISOString().split('T')[0];
    
    // 🟢 পপআপে দেখানোর জন্য ডিফল্ট টাইম (24-hour format needed for input type="time")
    let defaultTimeStr = "";
    if (student.class_time) {
        // যদি স্টুডেন্টের 12-hour (যেমন: 04:30 PM) ফরম্যাটে সেভ থাকে, তবে সেটা 24-hour এ কনভার্ট করতে হবে
        try {
            const [timePart, modifier] = student.class_time.split(' ');
            if (modifier) {
                let [hours, minutes] = timePart.split(':');
                if (hours === '12') hours = '00';
                if (modifier.toUpperCase() === 'PM') hours = parseInt(hours, 10) + 12;
                defaultTimeStr = `${hours.toString().padStart(2, '0')}:${minutes}`;
            } else {
                // যদি আগে থেকেই 24-hour ফরম্যাটে থাকে
                defaultTimeStr = student.class_time;
            }
        } catch(e) {
            defaultTimeStr = student.class_time;
        }
    }

    const { value: formValues, isConfirmed } = await Swal.fire({
        title: 'Select Class Schedule',
        html: `
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:15px;">
                Sending reminder to <b>${student.name}</b> for ${targetDayName}'s class.
            </p>
            
            <div style="text-align: left; margin-bottom: 10px;">
                <label style="font-size:12px; font-weight:bold; color:var(--text-main); margin-left: 5px;">Class Date:</label>
                <input type="date" id="swal-class-date" class="swal2-input" value="${defaultDateStr}" style="width: 100%; font-size: 15px; font-weight: bold; color: var(--primary); margin-top: 5px;">
            </div>
            
            <div style="text-align: left;">
                <label style="font-size:12px; font-weight:bold; color:var(--text-main); margin-left: 5px;">Class Time:</label>
                <input type="time" id="swal-class-time" class="swal2-input" value="${defaultTimeStr}" style="width: 100%; font-size: 15px; font-weight: bold; color: var(--primary); margin-top: 5px;">
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-paper-plane"></i> Send',
        confirmButtonColor: type === 'wa' ? '#25D366' : '#0ea5e9',
        cancelButtonColor: '#ef4444',
        preConfirm: () => {
            const d = document.getElementById('swal-class-date').value;
            const t = document.getElementById('swal-class-time').value;
            if (!d) {
                Swal.showValidationMessage('Please select a date!');
                return false;
            }
            return { date: d, time: t };
        }
    });

    if (isConfirmed && formValues) {
        const selectedDate = formValues.date;
        const selectedTimeInput = formValues.time;
        
        // 🟢 ইউজারের সিলেক্ট করা ডেট ক্যালকুলেট করা হচ্ছে
        const selectedD = new Date(selectedDate);
        const formattedDate = selectedD.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        const daysArr = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        const selectedDayName = daysArr[selectedD.getDay()];
        
        // 🟢 চেক করা হচ্ছে সিলেক্ট করা ডেটটা 'আজ', 'আগামীকাল' নাকি অন্য কোনো দিন
        const t = new Date();
        const tom = new Date(t);
        tom.setDate(t.getDate() + 1);
        
        const isToday = selectedD.toDateString() === t.toDateString();
        const isTomorrow = selectedD.toDateString() === tom.toDateString();
        
        let datePhrase = "";
        if (isTomorrow) {
            datePhrase = `tomorrow (${formattedDate})`;
        } else if (isToday) {
            datePhrase = `today (${formattedDate})`;
        } else {
            datePhrase = `on ${selectedDayName} (${formattedDate})`;
        }
        
        // 🟢 ইউজারের সিলেক্ট করা টাইম 12-Hour ফরম্যাটে কনভার্ট করা হচ্ছে
        let finalTimeDisplay = 'your scheduled time';
        if (selectedTimeInput) {
            finalTimeDisplay = window.formatTime12H(selectedTimeInput);
        } else if (scheduledTime) {
            finalTimeDisplay = scheduledTime;
        }
        
        const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
        
        // 🟢 মেসেজ বডি
        const msgBody = `Reminder: Hello ${student.name}, you have a ${student.class || 'Music'} class ${datePhrase} at ${finalTimeDisplay}. Please be on time.\n\nRegards,\nSrikanta Banerjee\n(${instName})`;

        let cleanPhone = student.phone ? student.phone.replace(/[^0-9]/g, '') : '';
        if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;

        // 🟢 মাস্টার ফাংশন কল করা হলো
    window.choosePhoneAndSend(student, type, msgBody);
    }
};
// 🟢 NEW FUNCTION: Delete Individual Payment Installment from Sales History
window.deletePaymentInstallment = function(saleId, payDate, payAmount) {
    Swal.fire({
        title: 'Delete Payment?',
        text: `Are you sure you want to delete this payment of ₹${payAmount}? This will update the total paid and due amount.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, Delete'
    }).then((result) => {
        if (result.isConfirmed) {
            const saleIndex = salesDataArray.findIndex(s => String(s.id) === String(saleId));
            if (saleIndex > -1) {
                let sale = salesDataArray[saleIndex];

                // ১. পেমেন্ট হিস্ট্রি থেকে নির্দিষ্ট এন্ট্রিটা মুছে ফেলা
                // একই তারিখে একই টাকার অংকের একাধিক এন্ট্রি থাকতে পারে, তাই প্রথম ম্যাচিংটা ডিলিট করা হচ্ছে
                const histIndex = sale.paymentHistory.findIndex(h => h.date === payDate && h.amount === payAmount);
                if (histIndex > -1) {
                    sale.paymentHistory.splice(histIndex, 1);
                }

                // ২. টোটাল পেইড এবং ডিউ অ্যামাউন্ট আপডেট করা
                sale.paid -= payAmount;
                sale.due += payAmount;

                // ৩. ডেটা সেভ করা
                salesDataArray[saleIndex] = sale;
                window.syncSalesToFirebase();
                window.renderSalesUI();

                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'success',
                    title: 'Payment installment deleted!',
                    showConfirmButton: false,
                    timer: 2000
                });
            }
        }
    });
};
// 🟢 NEW FUNCTION: Edit Individual Payment Installment
window.editPaymentInstallment = async function(saleId, payDate, payAmount) {
    const saleIndex = salesDataArray.findIndex(s => String(s.id) === String(saleId));
    if (saleIndex === -1) return;
    let sale = salesDataArray[saleIndex];

    const histIndex = sale.paymentHistory.findIndex(h => h.date === payDate && h.amount === payAmount);
    if (histIndex === -1) return;
    
    const hist = sale.paymentHistory[histIndex];

    const { value: formValues } = await Swal.fire({
        title: 'Edit Payment',
        html: `
            <div style="text-align: left; margin-bottom: 15px;">
                <label style="font-size: 12px; font-weight: bold; color: var(--text-main); display: block; margin-bottom: 5px;">Amount (₹):</label>
                <input type="number" id="edit-install-pay" value="${hist.amount}" style="width: 100%; height: 40px; border-radius: 8px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-main); font-size: 16px; font-weight: bold; padding: 0 10px; box-sizing: border-box; outline: none;">
            </div>
            
            <div style="text-align: left; margin-bottom: 15px;">
                <label style="font-size: 12px; font-weight: bold; color: var(--text-main); display: block; margin-bottom: 5px;">Payment Date:</label>
                <input type="date" id="edit-install-date" value="${hist.date}" style="width: 100%; height: 40px; border-radius: 8px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-main); font-size: 14px; font-weight: bold; padding: 0 10px; box-sizing: border-box; outline: none;">
            </div>

            <div style="display: flex; gap: 10px; margin-bottom: 10px; text-align: left;">
                <div style="flex: 1;">
                    <label style="font-size: 11px; font-weight: bold; color: var(--text-muted); display: block; margin-bottom: 5px;">Payment Mode</label>
                    <select id="edit-install-mode" class="swal2-input" style="width: 100%; margin: 0; font-size: 14px; padding: 0 10px; height: 40px; box-sizing: border-box; outline:none;">
                        <option value="Cash" ${hist.mode === 'Cash' ? 'selected' : ''}>Cash</option>
                        <option value="Online" ${hist.mode === 'Online' ? 'selected' : ''}>Online / UPI</option>
                    </select>
                </div>
                <div style="flex: 1.5;">
                    <label style="font-size: 11px; font-weight: bold; color: var(--text-muted); display: block; margin-bottom: 5px;">Txn ID / Note</label>
                    <input type="text" id="edit-install-note" value="${hist.note || ''}" class="swal2-input" placeholder="Any note or Txn ID..." style="width: 100%; margin: 0; font-size: 14px; padding: 0 10px; height: 40px; box-sizing: border-box; outline:none;">
                </div>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Update Payment',
        confirmButtonColor: 'var(--warning)',
        cancelButtonColor: '#64748b',
        preConfirm: () => {
            const amt = parseFloat(document.getElementById('edit-install-pay').value);
            const date = document.getElementById('edit-install-date').value;
            const mode = document.getElementById('edit-install-mode').value;
            const note = document.getElementById('edit-install-note').value.trim();

            if (isNaN(amt) || amt <= 0) {
                Swal.showValidationMessage('Please enter a valid amount!');
                return false;
            }
            if (!date) {
                Swal.showValidationMessage('Please select a date!');
                return false;
            }
            return { amt, date, mode, note };
        }
    });

    if (formValues) {
        // ১. টোটাল পেইড এবং ডিউ থেকে পুরোনো অ্যামাউন্ট বাদ দিয়ে নতুন অ্যামাউন্ট যোগ করা
        sale.paid = (sale.paid - hist.amount) + formValues.amt;
        sale.due = sale.price - sale.paid;

        // ২. হিস্ট্রি আপডেট করা
        sale.paymentHistory[histIndex] = {
            date: formValues.date,
            amount: formValues.amt,
            mode: formValues.mode,
            note: formValues.note
        };

        // ৩. লেটেস্ট পেমেন্ট মোড এবং নোট মেইন রেকর্ডে আপডেট করা
        sale.paymentMode = formValues.mode;
        if(formValues.note) sale.txnNote = formValues.note;
        else sale.txnNote = ""; // যদি নোট মুছে দেয়, তবে ফাঁকা করে দেবে

        // ৪. ডেটা সেভ করা
        salesDataArray[saleIndex] = sale;
        window.syncSalesToFirebase();
        window.renderSalesUI();

        Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: 'Payment updated!',
            showConfirmButton: false,
            timer: 2000
        });
    }
};
// 🟢 NEW: Render Installment Inputs inside Edit Form
window.renderEditInstallmentsUI = function() {
    let container = document.getElementById('dynamicEditInstallmentContainer');
    
    // যদি আগে থেকে কন্টেইনার না থাকে, তবে 'Amount Paid' সেকশনের জায়গায় এটা বসাবে
    if (!container) {
        const amountDiv = document.getElementById('amountPaid').parentNode;
        amountDiv.style.display = 'none'; // পুরনো সিঙ্গেল অ্যামাউন্ট বক্স লুকানো হলো
        
        // পুরনো পেমেন্ট মোড এবং নোট বক্সও লুকানো হলো, কারণ এগুলো প্রতিটা কিস্তির সাথে থাকবে
        const modeDiv = document.getElementById('salePaymentMode')?.parentNode;
        const noteDiv = document.getElementById('saleTxnNote')?.parentNode;
        if(modeDiv) modeDiv.style.display = 'none';
        if(noteDiv) noteDiv.style.display = 'none';

        container = document.createElement('div');
        container.id = 'dynamicEditInstallmentContainer';
        container.style.width = '100%';
        container.style.marginTop = '15px';
        amountDiv.parentNode.insertBefore(container, amountDiv);
    }

    let html = `<h4 style="margin:0 0 10px 0; color:var(--text-main); font-size:14px;"><i class="fas fa-history" style="color:var(--primary);"></i> Edit Payment History</h4>`;
    let totalPaidInEdit = 0;

    if (window.tempEditInstallments.length === 0) {
        html += `<div style="color:var(--danger); font-size:12px; margin-bottom:10px;">No payments made yet.</div>`;
    } else {
        window.tempEditInstallments.forEach((hist, index) => {
            totalPaidInEdit += parseFloat(hist.amount) || 0;
            // 🟢 প্রতিটা কিস্তির জন্য আলাদা বক্স
            html += `
            <div style="background:var(--bg-input); padding:10px; border-radius:8px; border:1px dashed var(--border-color); margin-bottom:10px; position:relative;">
                <div style="font-size:11px; font-weight:bold; color:var(--text-muted); margin-bottom:5px;">Installment ${index + 1}</div>
                
                <div style="display:flex; gap:10px; margin-bottom:8px;">
                    <input type="number" id="edit-inst-amt-${index}" value="${hist.amount}" class="swal2-input" placeholder="Amount (₹)" style="margin:0; width:50%; font-size:14px; height:38px; box-sizing:border-box;" oninput="window.updateEditInstallmentData(${index}, 'amount', this.value)">
                    <input type="date" id="edit-inst-date-${index}" value="${hist.date}" class="swal2-input" style="margin:0; width:50%; font-size:13px; height:38px; box-sizing:border-box;" onchange="window.updateEditInstallmentData(${index}, 'date', this.value)">
                </div>
                
                <div style="display:flex; gap:10px;">
                    <select id="edit-inst-mode-${index}" class="swal2-input" style="margin:0; width:35%; font-size:13px; height:38px; padding:0 5px;" onchange="window.updateEditInstallmentData(${index}, 'mode', this.value)">
                        <option value="Cash" ${hist.mode === 'Cash' ? 'selected' : ''}>Cash</option>
                        <option value="Online" ${hist.mode === 'Online' ? 'selected' : ''}>Online</option>
                    </select>
                    <input type="text" id="edit-inst-note-${index}" value="${hist.note || ''}" class="swal2-input" placeholder="Txn ID / Note" style="margin:0; width:65%; font-size:13px; height:38px; box-sizing:border-box;" oninput="window.updateEditInstallmentData(${index}, 'note', this.value)">
                </div>
                
                <button onclick="window.removeEditInstallment(${index})" style="position:absolute; top:5px; right:5px; background:none; border:none; color:var(--danger); cursor:pointer; font-size:14px;"><i class="fas fa-times-circle"></i></button>
            </div>`;
        });
    }

    html += `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px;">
            <div style="font-size:14px; font-weight:bold; color:var(--success);">Total Paid: ₹${totalPaidInEdit}</div>
            <button onclick="window.addNewEditInstallment()" style="background:var(--primary); color:white; border:none; padding:6px 12px; border-radius:6px; font-size:12px; cursor:pointer;"><i class="fas fa-plus"></i> Add Installment</button>
        </div>
    `;

    container.innerHTML = html;
};

// ডাটা আপডেট করা
window.updateEditInstallmentData = function(index, field, value) {
    if (field === 'amount') window.tempEditInstallments[index].amount = parseFloat(value) || 0;
    else window.tempEditInstallments[index][field] = value;
    
    // 🟢 ডেটা আপডেট হওয়ার সাথে সাথেই UI এবং Due রিক্যালকুলেট করবে
    window.renderEditInstallmentsUI();
    window.calculateSaleDue(); 
};

// কিস্তি রিমুভ করা
window.removeEditInstallment = function(index) {
    window.tempEditInstallments.splice(index, 1);
    window.renderEditInstallmentsUI();
    window.calculateSaleDue(); // 🟢 যোগ করা হলো
};

// নতুন কিস্তি যোগ করা
window.addNewEditInstallment = function() {
    window.tempEditInstallments.push({
        date: new Date().toISOString().split('T')[0],
        amount: 0,
        mode: 'Cash',
        note: ''
    });
    window.renderEditInstallmentsUI();
    window.calculateSaleDue(); // 🟢 যোগ করা হলো
};
// 🟢 MASTER FUNCTION (FIXED: পেছনের Payment Saved বা অন্য Swal Popup আর বন্ধ হবে না)
window.choosePhoneAndSend = async function(studentObj, type, msgBody = '') {
    let primaryPhone = studentObj.phone || studentObj.guestPhone || '';
    let alternatePhone = studentObj.altPhone || '';
    let selectedPhone = primaryPhone;

    // যদি দুটো নম্বরই থাকে, তবে Swal.fire-এর বদলে আলাদা কাস্টম পপআপ দেখাবে
    if (primaryPhone && alternatePhone && alternatePhone.trim() !== '') {
        const btnColor = type === 'wa' ? '#25D366' : (type === 'sms' ? '#0ea5e9' : '#059669');

        const chosenPhone = await new Promise((resolve) => {
            const oldOverlay = document.getElementById('customPhonePickerOverlay');
            if (oldOverlay) oldOverlay.remove();

            const overlay = document.createElement('div');
            overlay.id = 'customPhonePickerOverlay';
            overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.65); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:15px; box-sizing:border-box; backdrop-filter:blur(2px);';

            overlay.innerHTML = `
                <div style="background:var(--bg-card); color:var(--text-main); width:100%; max-width:340px; border-radius:18px; padding:22px 18px; box-shadow:0 15px 35px rgba(0,0,0,0.35); border:1px solid var(--border-color); text-align:center; font-family:'Poppins', sans-serif;">
                    <div style="font-size:20px; font-weight:800; color:var(--text-main); margin-bottom:6px;">Select Number</div>
                    <p style="font-size:13px; color:var(--text-muted); margin:0 0 15px 0;">Which number do you want to use?</p>
                    
                    <div style="display:flex; flex-direction:column; gap:10px; text-align:left; margin-bottom:18px;">
                        <label class="custom-phone-card" data-phone="${primaryPhone}" style="display:flex; align-items:center; gap:12px; padding:12px 15px; border-radius:12px; background:var(--bg-body); border:2px solid var(--primary); cursor:pointer; transition:0.2s;">
                            <input type="radio" name="customPhoneChoice" value="${primaryPhone}" checked style="width:18px; height:18px; accent-color:var(--primary); cursor:pointer; margin:0;">
                            <div>
                                <div style="font-size:11px; font-weight:700; color:var(--text-muted); text-transform:uppercase;">Primary</div>
                                <div style="font-size:16px; font-weight:800; color:var(--text-main); margin-top:2px;">${primaryPhone}</div>
                            </div>
                        </label>

                        <label class="custom-phone-card" data-phone="${alternatePhone}" style="display:flex; align-items:center; gap:12px; padding:12px 15px; border-radius:12px; background:var(--bg-input); border:2px solid var(--border-color); cursor:pointer; transition:0.2s;">
                            <input type="radio" name="customPhoneChoice" value="${alternatePhone}" style="width:18px; height:18px; accent-color:var(--primary); cursor:pointer; margin:0;">
                            <div>
                                <div style="font-size:11px; font-weight:700; color:var(--text-muted); text-transform:uppercase;">Alternate</div>
                                <div style="font-size:16px; font-weight:800; color:var(--text-main); margin-top:2px;">${alternatePhone}</div>
                            </div>
                        </label>
                    </div>

                    <div style="display:flex; gap:10px; justify-content:center;">
                        <button id="customPhoneProceedBtn" style="flex:1; background:${btnColor}; color:#fff; border:none; padding:11px 14px; border-radius:10px; font-size:14px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                            <i class="fas fa-paper-plane"></i> Proceed
                        </button>
                        <button id="customPhoneCancelBtn" style="flex:1; background:#ef4444; color:#fff; border:none; padding:11px 14px; border-radius:10px; font-size:14px; font-weight:700; cursor:pointer;">
                            Cancel
                        </button>
                    </div>
                </div>
            `;

            document.body.appendChild(overlay);

            let currentChoice = primaryPhone;
            const cards = overlay.querySelectorAll('.custom-phone-card');
            cards.forEach(card => {
                card.addEventListener('click', () => {
                    currentChoice = card.getAttribute('data-phone');
                    cards.forEach(c => {
                        c.style.borderColor = 'var(--border-color)';
                        c.style.background = 'var(--bg-input)';
                    });
                    card.style.borderColor = 'var(--primary)';
                    card.style.background = 'var(--bg-body)';
                    card.querySelector('input[type="radio"]').checked = true;
                });
            });

            overlay.querySelector('#customPhoneProceedBtn').addEventListener('click', () => {
                overlay.remove();
                resolve(currentChoice);
            });

            overlay.querySelector('#customPhoneCancelBtn').addEventListener('click', () => {
                overlay.remove();
                resolve(null);
            });

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.remove();
                    resolve(null);
                }
            });
        });

        if (!chosenPhone) return; // User cancelled
        selectedPhone = chosenPhone;
    } else if (!primaryPhone && alternatePhone) {
        selectedPhone = alternatePhone;
    }

    if (!selectedPhone) {
        Swal.fire('Error', 'No valid phone number found!', 'error');
        return;
    }

    // মেসেজ পাঠানো বা কল করা
    let cleanPhone = String(selectedPhone).replace(/[^0-9]/g, '');
    if (type === 'wa') {
        if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
        window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msgBody)}`, '_blank');
    } else if (type === 'sms') {
        window.open(`sms:${selectedPhone}?body=${encodeURIComponent(msgBody)}`, '_self');
    } else if (type === 'call') {
        window.location.href = `tel:${selectedPhone}`;
    }
};

// 🟢 NEW FUNCTION: কল করার জন্য মাস্টার ফাংশন (Guest সাপোর্ট সহ)
window.callStudent = function(studentId) {
    let student;
    if (studentId === 'guest') {
        try {
            const gDataStr = document.getElementById('saleSelectedName').dataset.guestData;
            const gData = gDataStr ? JSON.parse(gDataStr) : {};
            student = { guestPhone: gData.phone || '' };
        } catch(e) { student = { guestPhone: '' }; }
    } else {
        student = students.find(s => s.id === parseInt(studentId));
    }
    
    if (student) {
        window.choosePhoneAndSend(student, 'call', ''); 
    } else {
        Swal.fire('Error', 'Student not found!', 'error');
    }
};
// 🟢 Today's Practice করা স্টুডেন্টদের ডিটেইলস পপ-আপে দেখানোর ফাংশন
window.showTodaysPracticingStudentsModal = function() {
    const todayDateStr = new Date().toLocaleDateString('en-IN');
    let practicedStudentIds = new Set();
    
    // আজকের দিনে যারা প্র্যাকটিস করেছে তাদের আইডিগুলো খোঁজা
    students.forEach(s => {
        if(s.practice_log && s.practice_log.length > 0) {
            if(s.practice_log.some(log => log.date === todayDateStr)) {
                practicedStudentIds.add(s.id);
            }
        }
    });

    if (practicedStudentIds.size === 0) return;

    let listHtml = '<div style="max-height: 65vh; overflow-y: auto; text-align: left; padding: 2px;">';
    
    practicedStudentIds.forEach(id => { 
        const s = students.find(student => student.id === id);
        if (s) {
            const photoSrc = s.photo ? s.photo : 'https://via.placeholder.com/60?text=S';
            
            let timeDisplay = ''; 
            if(s.class_time) { 
                const [h, m] = s.class_time.split(':'); 
                const ampm = h >= 12 ? 'PM' : 'AM'; 
                const h12 = h % 12 || 12; 
                timeDisplay = `${h12}:${m} ${ampm}`; 
            } 
            const classSchedule = (s.class_day || s.class_time) ? `${s.class_day || ''} ${timeDisplay}`.trim() : '';

            // 🟢 পপ-আপের ভেতরে প্রতিটি স্টুডেন্টের কার্ড ডিজাইন
            listHtml += `
            <div style="border: 1px solid var(--border-color); border-radius: 10px; padding: 12px; margin-bottom: 12px; background: var(--bg-card); box-shadow: 0 2px 4px rgba(0,0,0,0.04);">
                
                <div style="font-size: 14px; color: var(--text-main); margin-bottom: 8px; font-weight: bold;">#${s.serial_no}</div>
                
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                    <img src="${photoSrc}" onclick="showStudentDetails(${s.id}); setTimeout(() => { document.getElementById('studentDetailsModal').style.zIndex='999999'; }, 50);" style="width: 45px; height: 45px; border-radius: 50%; border: 2px solid var(--primary); object-fit: cover; flex-shrink: 0; cursor: pointer;">
                    
                    <div style="line-height: 1.3;">
                        <div onclick="showStudentDetails(${s.id}); setTimeout(() => { document.getElementById('studentDetailsModal').style.zIndex='999999'; }, 50);" style="font-size: 15px; font-weight: bold; color: var(--text-main); cursor: pointer;">${s.name}</div>
                        <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${s.phone || 'N/A'}</div>
                        <div style="font-size: 11px; color: var(--text-muted);">${classSchedule}</div>
                    </div>
                </div>

                <div style="display: flex; flex-direction: row; gap: 5px; width: 100%;">
                    <button onclick="window.callStudent(${s.id})" style="flex: 1; background: var(--info); color: white; border: none; padding: 6px 0; border-radius: 6px; font-size: 12px; font-weight: 600; text-align: center; display: flex; align-items: center; justify-content: center; gap: 4px; cursor: pointer;">
                        <i class="fas fa-phone-alt"></i> Call
                    </button>
                    
                    <button onclick="window.sendGeneralMsg('wa', ${s.id})" style="flex: 1; background: #25D366; color: white; border: none; padding: 6px 0; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        <i class="fab fa-whatsapp"></i> WA
                    </button>
                    
                    <button onclick="window.sendGeneralMsg('sms', ${s.id})" style="flex: 1; background: var(--warning); color: white; border: none; padding: 6px 0; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        <i class="fas fa-sms"></i> SMS
                    </button>
                </div>
            </div>`;
        }
    }); 
    
    listHtml += '</div>';

    Swal.fire({
        title: `<div style="text-align: left; font-size: 16px; font-weight: 800; color: var(--text-main); border-bottom: 1px solid var(--border-color); padding-bottom: 8px; margin-bottom: 5px;">Today's Practice (${practicedStudentIds.size} Students)</div>`,
        html: listHtml,
        showConfirmButton: false,
        showCloseButton: true,
        background: 'var(--bg-body)',
        width: '95%',
        padding: '10px'
    });
};
// =========================================================
// 🟢 DASHBOARD: EXPECTED JOINING DATE ALERT (TODAY & TOMORROW)
// =========================================================
window.renderDashboardInquiryAlert = function() {
    const birthdayBox = document.getElementById('birthdayAlertBox');
    if (!birthdayBox || !birthdayBox.parentNode) return;

    let inqAlertBox = document.getElementById('dashboardInquiryAlertBox');
    if (!inqAlertBox) {
        inqAlertBox = document.createElement('div');
        inqAlertBox.id = 'dashboardInquiryAlertBox';
        birthdayBox.parentNode.insertBefore(inqAlertBox, birthdayBox.nextSibling);
    }

    if (!Array.isArray(window.inquiries) || window.inquiries.length === 0) {
        inqAlertBox.style.display = 'none';
        return;
    }

    // লোকাল ডেট (YYYY-MM-DD) বের করার ফাংশন যাতে রাত ১২টার পর ডেট ভুল না হয়
    const getLocalDateStr = (dateObj) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const todayStr = getLocalDateStr(today);
    const tomorrowStr = getLocalDateStr(tomorrow);

    // যাদের Expected Joining Date আজ অথবা আগামীকাল (আগের দিন) এবং Done করা হয়নি
    let dueInquiries = window.inquiries.filter(inq =>
        inq.joiningDate &&
        !inq.followUpCompleted &&
        (inq.joiningDate === todayStr || inq.joiningDate === tomorrowStr)
    );

    if (dueInquiries.length === 0) {
        inqAlertBox.style.display = 'none';
        return;
    }

    // আজকের জয়েনিংগুলো উপরে, তারপর আগামীকালেরগুলো সাজানো
    dueInquiries.sort((a, b) => a.joiningDate.localeCompare(b.joiningDate));

    let html = `
    <div style="background: var(--bg-card); padding: 15px; border-radius: 12px; margin-top: 15px; border: 1.5px dashed #f59e0b; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
        <h4 style="margin: 0 0 10px 0; color: #f59e0b; font-size: 14px; display: flex; align-items: center; gap: 6px;">
            <i class="fas fa-user-plus fa-shake"></i> Expected Joining Alert (${dueInquiries.length})
        </h4>
        <div class="scroller-box" style="display: flex; flex-direction: column; gap: 8px; max-height: 240px; overflow-y: auto; padding-right: 5px;">
    `;

    dueInquiries.forEach(inq => {
        const isToday = (inq.joiningDate === todayStr);
        const dayBadge = isToday
            ? `<span style="background: #ef4444; color: #fff; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 10px; white-space: nowrap;">JOINING TODAY</span>`
            : `<span style="background: #f59e0b; color: #fff; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 10px; white-space: nowrap;">TOMORROW</span>`;

        const borderClr = isToday ? '#ef4444' : '#f59e0b';
        const displayName = (inq.name && inq.name !== 'Unknown') ? inq.name : 'Unknown Caller';
        const classInfo = inq.className ? ` • ${inq.className}` : '';
        const formattedJoinDate = new Date(inq.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

        html += `
            <div style="display:flex; flex-direction:column; gap:10px; background: var(--bg-input); padding:12px; border-radius:10px; border-left: 4px solid ${borderClr}; border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <div style="line-height: 1.35;">
                        <strong style="color: var(--text-main); font-size: 14px;">${displayName}</strong>
                        <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                            <i class="fas fa-phone-alt" style="color: #10b981;"></i> ${inq.phone}${classInfo}
                        </div>
                        <div style="font-size: 11px; color: ${borderClr}; font-weight: 700; margin-top: 2px;">
                            <i class="far fa-calendar-check"></i> Joining Date: ${formattedJoinDate}
                        </div>
                        ${inq.note ? `<div style="font-size: 11px; color: var(--text-muted); margin-top: 3px;">📝 ${inq.note}</div>` : ''}
                    </div>
                    ${dayBadge}
                </div>

                <div style="display:flex; gap: 6px; align-items:center;">
                    <button onclick="window.sendDashboardInquiryMsg('${inq.id}', 'call', ${isToday})" style="flex:1; background: var(--info); color:white; border:none; padding:8px; border-radius:6px; font-size:13px; cursor:pointer; display:flex; align-items:center; justify-content:center;" title="Call">
                        <i class="fas fa-phone-alt"></i>
                    </button>
                    <button onclick="window.sendDashboardInquiryMsg('${inq.id}', 'wa', ${isToday})" style="flex:1; background:#25D366; color:white; border:none; padding:8px; border-radius:6px; font-size:15px; cursor:pointer; display:flex; align-items:center; justify-content:center;" title="WhatsApp">
                        <i class="fab fa-whatsapp"></i>
                    </button>
                    <button onclick="window.sendDashboardInquiryMsg('${inq.id}', 'sms', ${isToday})" style="flex:1; background: var(--warning); color:white; border:none; padding:8px; border-radius:6px; font-size:13px; cursor:pointer; display:flex; align-items:center; justify-content:center;" title="SMS">
                        <i class="fas fa-sms"></i>
                    </button>
                    <button onclick="window.markInquiryFollowUpComplete('${inq.id}')" style="flex:1; background: var(--success); color:white; border:none; padding:8px; border-radius:6px; font-size:13px; cursor:pointer; display:flex; align-items:center; justify-content:center;" title="Mark Done">
                        <i class="fas fa-check-circle"></i>
                    </button>
                </div>
            </div>
        `;
    });

    html += `</div></div>`;
    inqAlertBox.innerHTML = html;
    inqAlertBox.style.display = 'block';
};

// 🟢 Dashboard অ্যালার্ট থেকে Call / WhatsApp / SMS পাঠানোর ফাংশন (With Joining Date)
window.sendDashboardInquiryMsg = function(id, type, isToday) {
    const inq = (window.inquiries || []).find(i => String(i.id) === String(id));
    if (!inq || !inq.phone) {
        Swal.fire('Error', 'Phone number not found!', 'error');
        return;
    }

    if (type === 'call') {
        window.choosePhoneAndSend({ phone: inq.phone }, 'call', '');
        return;
    }

    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const myName = typeof MY_NAME !== 'undefined' ? MY_NAME : 'Srikanta Banerjee';
    const greetingName = (inq.name && inq.name !== 'Unknown') ? ` ${inq.name}` : '';
    const isWA = (type === 'wa');

    const classText = inq.className
        ? ` for the ${isWA ? '*' + inq.className + '*' : inq.className} class`
        : '';

    const dayWord = isToday ? 'today' : 'tomorrow';
    const formattedJoinDate = inq.joiningDate
        ? new Date(inq.joiningDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        : '';
    const datePhrase = formattedJoinDate ? `${dayWord} (${formattedJoinDate})` : dayWord;

    const msgBody = `Hello${greetingName},\n\nThis is a gentle reminder regarding your joining date ${datePhrase}${classText}. Let me know if you have any questions.\n\nRegards,\n${myName}\n(${instName})`;

    window.choosePhoneAndSend({ phone: inq.phone }, type, msgBody);
};
// 🟢 Detailed Report-এর Total / Present / Absent বক্সে ক্লিক করলে স্টুডেন্ট লিস্ট পপআপ দেখাবে
window.showReportCategoryStudents = function(type) {
    if (!window.currentReportStudentLists) return;

    const list = window.currentReportStudentLists[type] || [];
    const period = window.currentReportStudentLists.period || '';

    let title = '';
    if (type === 'total') title = `Total Students (${list.length}) - ${period}`;
    else if (type === 'present') title = `Present Students (${list.length}) - ${period}`;
    else if (type === 'absent') title = `Absent Students (${list.length}) - ${period}`;

    document.getElementById('classStudentsTitle').textContent = title;
    const tableBody = document.querySelector('#classStudentsTable tbody');
    const tableHead = document.querySelector('#classStudentsTable thead tr');

    tableHead.innerHTML = '<th>ID</th><th>Student</th><th>Contact</th>';
    tableBody.innerHTML = '';

    if (list.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">No students found.</td></tr>';
    } else {
        list.forEach(s => {
            // 🟢 স্টুডেন্টের নামে ক্লিক করলে যাতে প্রোফাইল পপআপ এই লিস্টের ওপরেই খোলে
            const studentCellHtml = getStudentHtml(s).replace(
                `showStudentDetails(${s.id})`,
                `window.openStudentProfileFromReport(${s.id})`
            );
            tableBody.innerHTML += `<tr><td>${s.serial_no}</td><td>${studentCellHtml}</td><td>${getAllContactButtons(s)}</td></tr>`;
        });
    }

    const modal = document.getElementById('classStudentsModal');
    if (modal) {
        modal.style.zIndex = '3500';
        modal.style.display = 'flex';
    }
};
// =========================================================================
// 🟢 MISSED CLASSES CHECKER (COMPLETE SYSTEM - REPORTS TAB + STAT POPUPS)
// =========================================================================

window.MISSED_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
window.missedTrackerState = window.missedTrackerState || { mode: 'date', filter: 'missed' };

function missedEscHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function missedParseLocalYMD(dateStr) {
    if (!dateStr) return null;
    const clean = String(dateStr).split('T')[0];
    const parts = clean.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function missedFormatDateIN(dateStr) {
    const dt = missedParseLocalYMD(dateStr);
    if (!dt) return dateStr;
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function missedGetLocalTodayYMD() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function missedIsStudentActiveOnDate(student, dateStr) {
    if (!student) return false;
    const targetDate = missedParseLocalYMD(dateStr);
    if (!targetDate) {
        return typeof window.isStudentCurrentlyActive === 'function' ? window.isStudentCurrentlyActive(student) : true;
    }
    targetDate.setHours(23, 59, 59, 999);

    if (student.joining_date) {
        const joinDate = missedParseLocalYMD(student.joining_date);
        if (joinDate) {
            joinDate.setHours(0, 0, 0, 0);
            if (targetDate < joinDate) return false;
        }
    }

    if (!student.status || !student.status.history || student.status.history.length === 0) {
        return student.status?.isActive !== false;
    }

    const history = [...student.status.history].sort((a, b) => {
        const da = missedParseLocalYMD(a.date) || new Date(a.date);
        const db = missedParseLocalYMD(b.date) || new Date(b.date);
        return da - db;
    });

    let currentStatus = 'Active';
    for (let i = 0; i < history.length; i++) {
        const hDate = missedParseLocalYMD(history[i].date) || new Date(history[i].date);
        hDate.setHours(0, 0, 0, 0);
        if (hDate <= targetDate) {
            currentStatus = history[i].status;
        } else {
            break;
        }
    }
    return currentStatus === 'Active';
}

function getMissedDataForDate(dateStr) {
    const dt = missedParseLocalYMD(dateStr);
    const dayName = dt ? window.MISSED_WEEKDAYS[dt.getDay()] : '';
    const dayRecords = (typeof attendance !== 'undefined' && attendance && attendance[dateStr]) ? attendance[dateStr] : {};
    const studentList = (typeof students !== 'undefined' && Array.isArray(students)) ? students : [];

    const scheduled = [];
    const present = [];
    const absent = [];
    const noteOnly = [];
    const unmarked = [];
    let scheduledTotal = 0;

    studentList.forEach(s => {
        const entry = dayRecords[s.id];
        const status = (entry && typeof entry === 'object') ? entry.status : (typeof entry === 'string' ? entry : null);
        const note = (entry && typeof entry === 'object' && entry.note) ? String(entry.note).trim() : '';
        const isActive = missedIsStudentActiveOnDate(s, dateStr);
        const isScheduled = isActive && ((s.class_day || '').trim().toLowerCase() === dayName.toLowerCase());

        if (isScheduled) scheduledTotal++;
        if (!isScheduled && !entry) return;

        let computedStatus = 'unmarked';
        if (status === 'present') {
            computedStatus = 'present';
            present.push({ student: s, status: 'present', note, isScheduled });
        } else if (status === 'absent') {
            computedStatus = 'absent';
            absent.push({ student: s, status: 'absent', note, isScheduled });
        } else if (note !== '') {
            computedStatus = 'noteOnly';
            noteOnly.push({ student: s, status: 'noteOnly', note, isScheduled });
        } else if (isScheduled) {
            computedStatus = 'unmarked';
            unmarked.push({ student: s, status: 'unmarked', note: '', isScheduled: true });
        }

        if (isScheduled) {
            scheduled.push({ student: s, status: computedStatus, note, isScheduled: true });
        }
    });

    const hasAnyRecord = (present.length + absent.length + noteOnly.length) > 0;
    const missed = [...absent, ...unmarked];

    return {
        dateStr,
        dayName,
        scheduledTotal,
        scheduled,
        present,
        absent,
        noteOnly,
        unmarked,
        missed,
        hasAnyRecord
    };
}

function attachMissedBtnClick(btn) {
    btn.onclick = function(e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        try {
            window.openMissedClassTracker();
        } catch (err) {
            console.error('Missed Classes Checker Error:', err);
            alert('Missed Classes Checker Error: ' + (err && err.message ? err.message : err));
        }
    };
}

function findReportsTabContainer() {
    const customSlot = document.getElementById('missedClassBtnSlot');
    if (customSlot) return customSlot;

    const commonIds = [
        'reports', 'report', 'reportsTab', 'reportTab',
        'reports-tab', 'report-tab', 'reportsSection', 'reportSection'
    ];
    for (const id of commonIds) {
        const el = document.getElementById(id);
        if (el) return el;
    }

    const attTab = document.getElementById('attendance');
    if (attTab && attTab.parentElement) {
        const sibling = Array.from(attTab.parentElement.children).find(el =>
            el !== attTab && /report/i.test(el.id || '')
        );
        if (sibling) return sibling;
    }

    return Array.from(document.querySelectorAll('div, section')).find(el => {
        const id = el.id || '';
        const cls = typeof el.className === 'string' ? el.className : '';
        return /report/i.test(id) &&
               /(tab|section|page|content|pane)/i.test(cls) &&
               !/modal|btn|button|table|row|header/i.test(id);
    }) || null;
}

window.injectMissedClassButton = function() {
    const target = findReportsTabContainer();
    if (!target) return;

    const existing = document.getElementById('openMissedClassBtn');
    if (existing) {
        attachMissedBtnClick(existing);
        if (target.contains(existing)) return;
        existing.remove();
    }

    const btn = document.createElement('button');
    btn.id = 'openMissedClassBtn';
    btn.type = 'button';
    btn.style.cssText = 'position:relative; z-index:20; pointer-events:auto; width:100%; margin:10px 0 14px 0; padding:12px 14px; border:none; border-radius:10px; background:linear-gradient(135deg, #ef4444, #dc2626); color:#ffffff; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 4px 10px rgba(239,68,68,0.28);';
    btn.innerHTML = '<i class="fas fa-user-times"></i> Missed Classes Checker (Date / Day)';
    attachMissedBtnClick(btn);

    if (target.id === 'missedClassBtnSlot') {
        target.appendChild(btn);
        return;
    }

    const firstEl = target.firstElementChild;
    const firstCls = firstEl && typeof firstEl.className === 'string' ? firstEl.className : '';
    if (firstEl && (/^H[1-6]$/.test(firstEl.tagName) || /header|title/i.test(firstCls))) {
        firstEl.insertAdjacentElement('afterend', btn);
    } else {
        target.insertBefore(btn, target.firstChild);
    }
};

window.openMissedClassTracker = function() {
    let modal = document.getElementById('missedClassesModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'missedClassesModal';
        modal.style.cssText = 'display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.72); z-index:999999; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; backdrop-filter:blur(3px);';

        modal.innerHTML = `
            <div style="background:var(--bg-card, #ffffff); color:var(--text-main, #111827); width:100%; max-width:520px; max-height:90vh; border-radius:18px; border:1px solid var(--border-color, #cbd5e1); box-shadow:0 15px 40px rgba(0,0,0,0.35); display:flex; flex-direction:column; overflow:hidden; font-family:'Poppins', sans-serif;">
                <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 16px; border-bottom:1px solid var(--border-color, #cbd5e1); background:var(--bg-card, #ffffff);">
                    <div style="font-size:16px; font-weight:900; color:var(--text-main, #111827); display:flex; align-items:center; gap:8px;">
                        <i class="fas fa-user-times" style="color:var(--danger, #ef4444);"></i> Missed Classes Checker
                    </div>
                    <button type="button" onclick="document.getElementById('missedClassesModal').style.display='none'" style="background:#ef4444; color:#fff; border:none; padding:6px 12px; border-radius:8px; font-size:12px; font-weight:800; cursor:pointer;">
                        <i class="fas fa-times"></i> Close
                    </button>
                </div>

                <div style="padding:12px 14px; border-bottom:1px dashed var(--border-color, #cbd5e1); background:var(--bg-body, #f8fafc);">
                    <div style="display:flex; gap:8px; margin-bottom:12px;">
                        <button id="missedModeDateBtn" type="button" onclick="window.switchMissedMode('date')" style="flex:1; padding:9px; border-radius:8px; border:1px solid var(--primary, #4f46e5); font-size:12.5px; font-weight:800; cursor:pointer;">
                            <i class="far fa-calendar-alt"></i> Date Wise
                        </button>
                        <button id="missedModeDayBtn" type="button" onclick="window.switchMissedMode('day')" style="flex:1; padding:9px; border-radius:8px; border:1px solid var(--border-color, #cbd5e1); font-size:12.5px; font-weight:800; cursor:pointer;">
                            <i class="fas fa-calendar-week"></i> Day Wise
                        </button>
                    </div>

                    <div id="missedDateControls" style="display:flex; gap:8px; align-items:center;">
                        <input type="date" id="missedDateInput" onchange="window.renderMissedClassResults()" style="flex:1; padding:9px 10px; border-radius:8px; border:1px solid var(--border-color, #cbd5e1); background:var(--bg-card, #ffffff); color:var(--text-main, #111827); font-size:13.5px; font-weight:700; box-sizing:border-box; outline:none;">
                        <button type="button" onclick="window.openMissedDateInAttendance(document.getElementById('missedDateInput').value)" style="background:var(--primary, #4f46e5); color:#fff; border:none; padding:9px 12px; border-radius:8px; font-size:12px; font-weight:700; cursor:pointer; white-space:nowrap;">
                            <i class="fas fa-external-link-alt"></i> Open
                        </button>
                    </div>

                    <div id="missedDayControls" style="display:none; gap:8px;">
                        <input type="month" id="missedMonthInput" onchange="window.renderMissedClassResults()" style="flex:1; padding:9px 8px; border-radius:8px; border:1px solid var(--border-color, #cbd5e1); background:var(--bg-card, #ffffff); color:var(--text-main, #111827); font-size:13px; font-weight:700; box-sizing:border-box; outline:none;">
                        <select id="missedWeekdaySelect" onchange="window.renderMissedClassResults()" style="flex:1; padding:9px 8px; border-radius:8px; border:1px solid var(--border-color, #cbd5e1); background:var(--bg-card, #ffffff); color:var(--text-main, #111827); font-size:13px; font-weight:700; box-sizing:border-box; outline:none;">
                            <option value="All">All Days</option>
                            <option value="Sunday">Sunday</option>
                            <option value="Monday">Monday</option>
                            <option value="Tuesday">Tuesday</option>
                            <option value="Wednesday">Wednesday</option>
                            <option value="Thursday">Thursday</option>
                            <option value="Friday">Friday</option>
                            <option value="Saturday">Saturday</option>
                        </select>
                    </div>

                    <div style="display:flex; gap:6px; margin-top:10px; flex-wrap:wrap;">
                        <button id="missedFilter_missed" type="button" onclick="window.setMissedFilter('missed')" style="flex:1; min-width:75px; padding:6px 8px; border-radius:20px; border:1px solid var(--border-color, #cbd5e1); font-size:11px; font-weight:800; cursor:pointer;">All Missed</button>
                        <button id="missedFilter_absent" type="button" onclick="window.setMissedFilter('absent')" style="flex:1; min-width:70px; padding:6px 8px; border-radius:20px; border:1px solid var(--border-color, #cbd5e1); font-size:11px; font-weight:800; cursor:pointer;">Absent (A)</button>
                        <button id="missedFilter_unmarked" type="button" onclick="window.setMissedFilter('unmarked')" style="flex:1; min-width:75px; padding:6px 8px; border-radius:20px; border:1px solid var(--border-color, #cbd5e1); font-size:11px; font-weight:800; cursor:pointer;">Unmarked</button>
                        <button id="missedFilter_noteOnly" type="button" onclick="window.setMissedFilter('noteOnly')" style="flex:1; min-width:75px; padding:6px 8px; border-radius:20px; border:1px solid var(--border-color, #cbd5e1); font-size:11px; font-weight:800; cursor:pointer;">Note Only</button>
                    </div>
                </div>

                <div id="missedResultsArea" style="padding:12px 14px; overflow-y:auto; flex:1; background:var(--bg-input, #f1f5f9);"></div>
            </div>
        `;

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.style.display = 'none';
        });

        document.body.appendChild(modal);
    }

    const attDateEl = document.getElementById('attendanceDate');
    const defaultDate = (attDateEl && attDateEl.value) ? attDateEl.value : missedGetLocalTodayYMD();
    const dateInputEl = document.getElementById('missedDateInput');
    if (dateInputEl) dateInputEl.value = defaultDate;

    const monthInput = document.getElementById('missedMonthInput');
    if (monthInput && !monthInput.value) monthInput.value = defaultDate.substring(0, 7);

    modal.style.display = 'flex';
    window.switchMissedMode(window.missedTrackerState.mode || 'date');
};

window.switchMissedMode = function(mode) {
    window.missedTrackerState.mode = mode;
    const dateBtn = document.getElementById('missedModeDateBtn');
    const dayBtn = document.getElementById('missedModeDayBtn');
    const dateCtrl = document.getElementById('missedDateControls');
    const dayCtrl = document.getElementById('missedDayControls');

    if (dateBtn && dayBtn && dateCtrl && dayCtrl) {
        if (mode === 'date') {
            dateBtn.style.background = 'var(--primary, #4f46e5)';
            dateBtn.style.color = '#fff';
            dateBtn.style.borderColor = 'var(--primary, #4f46e5)';
            dayBtn.style.background = 'var(--bg-card, #ffffff)';
            dayBtn.style.color = 'var(--text-main, #111827)';
            dayBtn.style.borderColor = 'var(--border-color, #cbd5e1)';
            dateCtrl.style.display = 'flex';
            dayCtrl.style.display = 'none';
        } else {
            dayBtn.style.background = 'var(--primary, #4f46e5)';
            dayBtn.style.color = '#fff';
            dayBtn.style.borderColor = 'var(--primary, #4f46e5)';
            dateBtn.style.background = 'var(--bg-card, #ffffff)';
            dateBtn.style.color = 'var(--text-main, #111827)';
            dateBtn.style.borderColor = 'var(--border-color, #cbd5e1)';
            dateCtrl.style.display = 'none';
            dayCtrl.style.display = 'flex';
        }
    }
    window.updateMissedFilterPillsUI();
    window.renderMissedClassResults();
};

window.setMissedFilter = function(filter) {
    window.missedTrackerState.filter = filter;
    window.updateMissedFilterPillsUI();
    window.renderMissedClassResults();
};

window.updateMissedFilterPillsUI = function() {
    const active = window.missedTrackerState.filter;
    const colors = {
        missed: '#ef4444',
        absent: '#dc2626',
        unmarked: '#f59e0b',
        noteOnly: '#0ea5e9'
    };
    ['missed', 'absent', 'unmarked', 'noteOnly'].forEach(key => {
        const el = document.getElementById('missedFilter_' + key);
        if (!el) return;
        if (key === active) {
            el.style.background = colors[key];
            el.style.color = '#fff';
            el.style.borderColor = colors[key];
        } else {
            el.style.background = 'var(--bg-card, #ffffff)';
            el.style.color = 'var(--text-main, #111827)';
            el.style.borderColor = 'var(--border-color, #cbd5e1)';
        }
    });
};

function buildMissedStudentCardHtml(item, dateStr) {
    const s = item.student;
    const photoSrc = s.photo || 'https://via.placeholder.com/40?text=S';
    const timeStr = s.class_time && typeof formatTime12H === 'function' ? formatTime12H(s.class_time) : (s.class_time || '');

    let badgeHtml = '';
    let borderClr = '#ef4444';
    if (item.status === 'present') {
        borderClr = '#10b981';
        badgeHtml = `<span style="background:#d1fae5; color:#047857; border:1px solid #6ee7b7; padding:2px 7px; border-radius:6px; font-size:10px; font-weight:800;">PRESENT</span>`;
    } else if (item.status === 'absent') {
        borderClr = '#dc2626';
        badgeHtml = `<span style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:2px 7px; border-radius:6px; font-size:10px; font-weight:800;">ABSENT</span>`;
    } else if (item.status === 'unmarked') {
        borderClr = '#f59e0b';
        badgeHtml = `<span style="background:#fef3c7; color:#b45309; border:1px solid #fcd34d; padding:2px 7px; border-radius:6px; font-size:10px; font-weight:800;">UNMARKED</span>`;
    } else if (item.status === 'noteOnly') {
        borderClr = '#0ea5e9';
        badgeHtml = `<span style="background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc; padding:2px 7px; border-radius:6px; font-size:10px; font-weight:800;">NOTE ONLY</span>`;
    }

    const extraTag = !item.isScheduled
        ? `<span style="font-size:10px; color:var(--text-muted, #64748b); margin-left:4px;">(Extra Day)</span>`
        : '';

    const noteLine = item.note
        ? `<div style="font-size:11px; color:var(--text-muted, #64748b); margin-top:4px; background:var(--bg-body, #f8fafc); padding:4px 7px; border-radius:6px; border:1px dashed var(--border-color, #cbd5e1); word-break:break-word;">📝 ${missedEscHtml(item.note)}</div>`
        : '';

    const msgStatus = (item.status === 'present' || item.status === 'noteOnly') ? item.status : 'missed';
    const hasPhone = (s.phone && String(s.phone).trim() !== '') || (s.altPhone && String(s.altPhone).trim() !== '');
    const contactBtns = hasPhone ? `
        <div style="display:flex; gap:6px; margin-top:8px;">
            <button type="button" onclick="window.callStudentFromMissed(${s.id})" style="flex:1; background:#059669; color:#fff; border:none; padding:6px 0; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;"><i class="fas fa-phone-alt"></i> Call</button>
            <button type="button" onclick="window.sendMissedClassMsg('wa', ${s.id}, '${dateStr}', '${msgStatus}')" style="flex:1; background:#25D366; color:#fff; border:none; padding:6px 0; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;"><i class="fab fa-whatsapp"></i> WA</button>
            <button type="button" onclick="window.sendMissedClassMsg('sms', ${s.id}, '${dateStr}', '${msgStatus}')" style="flex:1; background:#0ea5e9; color:#fff; border:none; padding:6px 0; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;"><i class="fas fa-sms"></i> SMS</button>
        </div>
    ` : `<div style="font-size:10.5px; color:var(--danger, #ef4444); margin-top:5px;">No phone number saved</div>`;

    return `
        <div style="background:var(--bg-card, #ffffff); border:1px solid var(--border-color, #cbd5e1); border-left:4px solid ${borderClr}; border-radius:10px; padding:10px; margin-bottom:8px; box-shadow:0 2px 4px rgba(0,0,0,0.03);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div onclick="window.openStudentFromMissedModal(${s.id})" style="display:flex; align-items:center; gap:9px; cursor:pointer; flex:1; min-width:0;">
                    <img src="${missedEscHtml(photoSrc)}" style="width:38px; height:38px; border-radius:50%; object-fit:cover; border:1px solid var(--border-color, #cbd5e1); flex-shrink:0;">
                    <div style="min-width:0;">
                        <div style="font-weight:800; font-size:13.5px; color:var(--text-main, #111827); line-height:1.25; word-break:break-word;">${missedEscHtml(s.name)}${extraTag}</div>
                        <div style="font-size:11px; color:var(--text-muted, #64748b); margin-top:2px;">${missedEscHtml(s.class || 'Music')}${timeStr ? ` • <i class="far fa-clock"></i> ${missedEscHtml(timeStr)}` : ''}</div>
                    </div>
                </div>
                <div style="flex-shrink:0;">${badgeHtml}</div>
            </div>
            ${noteLine}
            ${contactBtns}
        </div>
    `;
}

window.renderMissedClassResults = function() {
    const area = document.getElementById('missedResultsArea');
    if (!area) return;

    const { mode, filter } = window.missedTrackerState;

    if (mode === 'date') {
        const dateEl = document.getElementById('missedDateInput');
        const dateStr = dateEl ? dateEl.value : '';
        if (!dateStr) {
            area.innerHTML = `<div style="text-align:center; padding:25px; color:var(--text-muted, #64748b); font-size:13px;">Please select a date.</div>`;
            return;
        }

        const data = getMissedDataForDate(dateStr);
        const list = data[filter] || [];

        let html = `
            <div style="background:var(--bg-card, #ffffff); border:1px solid var(--border-color, #cbd5e1); border-radius:12px; padding:12px; margin-bottom:12px;">
                <div style="text-align:center; font-size:14px; font-weight:800; color:var(--primary, #4f46e5); margin-bottom:10px;">
                    <i class="far fa-calendar-check"></i> ${missedFormatDateIN(dateStr)} (${data.dayName})
                </div>
                <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center;">
                    <div onclick="window.openMissedStatPopup('${dateStr}', 'scheduled')" title="View Scheduled Students" style="cursor:pointer; background:var(--bg-input, #f1f5f9); padding:7px 4px; border-radius:8px; border:1px solid var(--border-color, #cbd5e1);">
                        <div style="font-size:9px; font-weight:700; color:var(--text-muted, #64748b);">SCHEDULED</div>
                        <div style="font-size:15px; font-weight:900; color:var(--text-main, #111827);">${data.scheduledTotal}</div>
                    </div>
                    <div onclick="window.openMissedStatPopup('${dateStr}', 'present')" title="View Present Students" style="cursor:pointer; background:rgba(16,185,129,0.1); padding:7px 4px; border-radius:8px; border:1px solid rgba(16,185,129,0.3);">
                        <div style="font-size:9px; font-weight:700; color:var(--success, #10b981);">PRESENT</div>
                        <div style="font-size:15px; font-weight:900; color:var(--success, #10b981);">${data.present.length}</div>
                    </div>
                    <div onclick="window.openMissedStatPopup('${dateStr}', 'absent')" title="View Absent Students" style="cursor:pointer; background:rgba(239,68,68,0.1); padding:7px 4px; border-radius:8px; border:1px solid rgba(239,68,68,0.3);">
                        <div style="font-size:9px; font-weight:700; color:var(--danger, #ef4444);">ABSENT</div>
                        <div style="font-size:15px; font-weight:900; color:var(--danger, #ef4444);">${data.absent.length}</div>
                    </div>
                    <div onclick="window.openMissedStatPopup('${dateStr}', 'unmarked')" title="View Unmarked Students" style="cursor:pointer; background:rgba(245,158,11,0.12); padding:7px 4px; border-radius:8px; border:1px solid rgba(245,158,11,0.35);">
                        <div style="font-size:9px; font-weight:700; color:#d97706;">UNMARKED</div>
                        <div style="font-size:15px; font-weight:900; color:#d97706;">${data.unmarked.length}</div>
                    </div>
                </div>
                ${data.noteOnly.length > 0 ? `<div onclick="window.openMissedStatPopup('${dateStr}', 'noteOnly')" style="cursor:pointer; text-align:center; font-size:11px; color:#0284c7; font-weight:700; margin-top:8px; text-decoration:underline;">📝 ${data.noteOnly.length} student(s) have Class Note only (No P/A)</div>` : ''}
            </div>
        `;

        if (!data.hasAnyRecord && data.scheduledTotal > 0) {
            html += `<div style="background:#fef3c7; color:#92400e; border:1px dashed #f59e0b; padding:10px; border-radius:10px; font-size:12px; font-weight:700; text-align:center; margin-bottom:10px;">
                ⚠️ No Present / Absent / Note entry was found for this date.
            </div>`;
        }

        if (list.length === 0) {
            html += `<div style="text-align:center; padding:24px 12px; background:var(--bg-card, #ffffff); border-radius:12px; border:1px dashed var(--border-color, #cbd5e1); color:var(--success, #10b981); font-size:13px; font-weight:700;">
                ✅ No students found for this filter.
            </div>`;
        } else {
            list.forEach(item => { html += buildMissedStudentCardHtml(item, dateStr); });
        }

        area.innerHTML = html;
        return;
    }

    const monthEl = document.getElementById('missedMonthInput');
    const weekdayEl = document.getElementById('missedWeekdaySelect');
    const monthStr = monthEl ? monthEl.value : '';
    const weekdayFilter = weekdayEl ? weekdayEl.value : 'All';
    if (!monthStr) {
        area.innerHTML = `<div style="text-align:center; padding:25px; color:var(--text-muted, #64748b); font-size:13px;">Please select a month.</div>`;
        return;
    }

    const [year, month] = monthStr.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    let totalDatesShown = 0;
    let totalAbsent = 0;
    let totalUnmarked = 0;
    let totalNoteOnly = 0;
    const studentMissCounts = {};
    let blocksHtml = '';

    for (let d = daysInMonth; d >= 1; d--) {
        const dt = new Date(year, month - 1, d);
        if (dt > todayEnd) continue;

        const dayName = window.MISSED_WEEKDAYS[dt.getDay()];
        if (weekdayFilter !== 'All' && dayName !== weekdayFilter) continue;

        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const data = getMissedDataForDate(dateStr);

        if (data.scheduledTotal === 0 && !data.hasAnyRecord) continue;

        totalDatesShown++;
        totalAbsent += data.absent.length;
        totalUnmarked += data.unmarked.length;
        totalNoteOnly += data.noteOnly.length;

        data.missed.forEach(item => {
            const key = String(item.student.id);
            if (!studentMissCounts[key]) {
                studentMissCounts[key] = { name: item.student.name, id: item.student.id, count: 0 };
            }
            studentMissCounts[key].count++;
        });

        const list = data[filter] || [];
        if (list.length === 0 && data.hasAnyRecord) continue;

        let dateCardsHtml = '';
        if (!data.hasAnyRecord) {
            dateCardsHtml += `<div style="background:#fef3c7; color:#92400e; border:1px dashed #f59e0b; padding:7px 10px; border-radius:8px; font-size:11px; font-weight:700; margin-bottom:8px; text-align:center;">⚠️ কোনো ক্লাস রেকর্ড নেই (ছুটি / বন্ধ থাকতে পারে)</div>`;
        }
        list.forEach(item => { dateCardsHtml += buildMissedStudentCardHtml(item, dateStr); });

        blocksHtml += `
            <div style="background:var(--bg-body, #f8fafc); border:1px solid var(--border-color, #cbd5e1); border-radius:12px; padding:10px; margin-bottom:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:8px; padding-bottom:6px; border-bottom:1px dashed var(--border-color, #cbd5e1);">
                    <div>
                        <div style="font-size:13.5px; font-weight:900; color:var(--text-main, #111827);">${missedFormatDateIN(dateStr)} <span style="color:var(--primary, #4f46e5);">(${dayName})</span></div>
                        <div style="font-size:10.5px; font-weight:700; color:var(--text-muted, #64748b); margin-top:2px;">
                            <span style="color:var(--success, #10b981);">${data.present.length} P</span> • 
                            <span style="color:var(--danger, #ef4444);">${data.absent.length} A</span> • 
                            <span style="color:#d97706;">${data.unmarked.length} Unmarked</span>
                            ${data.noteOnly.length > 0 ? ` • <span style="color:#0284c7;">${data.noteOnly.length} Note</span>` : ''}
                        </div>
                    </div>
                    <button type="button" onclick="window.openMissedDateInAttendance('${dateStr}')" style="background:var(--primary, #4f46e5); color:#fff; border:none; padding:5px 10px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">Open</button>
                </div>
                ${dateCardsHtml}
            </div>
        `;
    }

    const topMissed = Object.values(studentMissCounts).sort((a, b) => b.count - a.count).slice(0, 6);
    let topMissedHtml = '';
    if (topMissed.length > 0) {
        topMissedHtml = `
            <div style="background:var(--bg-card, #ffffff); border:1px solid var(--border-color, #cbd5e1); border-radius:10px; padding:10px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:800; color:var(--danger, #ef4444); margin-bottom:6px;"><i class="fas fa-chart-bar"></i> Most Missed Students (${weekdayFilter === 'All' ? 'All Days' : weekdayFilter}):</div>
                <div style="display:flex; flex-wrap:wrap; gap:6px;">
                    ${topMissed.map(st => `<span onclick="window.openStudentFromMissedModal(${st.id})" style="cursor:pointer; background:rgba(239,68,68,0.1); color:var(--danger, #ef4444); border:1px solid rgba(239,68,68,0.3); padding:3px 9px; border-radius:14px; font-size:11px; font-weight:800;">${missedEscHtml(st.name)} (${st.count})</span>`).join('')}
                </div>
            </div>
        `;
    }

    const summaryBar = `
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; margin-bottom:10px;">
            <div style="background:var(--bg-card, #ffffff); padding:7px 4px; border-radius:8px; border:1px solid var(--border-color, #cbd5e1);">
                <div style="font-size:9px; font-weight:700; color:var(--text-muted, #64748b);">DATES</div>
                <div style="font-size:15px; font-weight:900; color:var(--primary, #4f46e5);">${totalDatesShown}</div>
            </div>
            <div style="background:var(--bg-card, #ffffff); padding:7px 4px; border-radius:8px; border:1px solid rgba(239,68,68,0.3);">
                <div style="font-size:9px; font-weight:700; color:var(--danger, #ef4444);">ABSENT</div>
                <div style="font-size:15px; font-weight:900; color:var(--danger, #ef4444);">${totalAbsent}</div>
            </div>
            <div style="background:var(--bg-card, #ffffff); padding:7px 4px; border-radius:8px; border:1px solid rgba(245,158,11,0.35);">
                <div style="font-size:9px; font-weight:700; color:#d97706;">UNMARKED</div>
                <div style="font-size:15px; font-weight:900; color:#d97706;">${totalUnmarked}</div>
            </div>
            <div style="background:var(--bg-card, #ffffff); padding:7px 4px; border-radius:8px; border:1px solid rgba(14,165,233,0.35);">
                <div style="font-size:9px; font-weight:700; color:#0284c7;">NOTE ONLY</div>
                <div style="font-size:15px; font-weight:900; color:#0284c7;">${totalNoteOnly}</div>
            </div>
        </div>
    `;

    area.innerHTML = summaryBar + topMissedHtml + (blocksHtml || `<div style="text-align:center; padding:24px 12px; background:var(--bg-card, #ffffff); border-radius:12px; border:1px dashed var(--border-color, #cbd5e1); color:var(--success, #10b981); font-size:13px; font-weight:700;">✅ No missed classes found for this month/day.</div>`);
};

window.openMissedDateInAttendance = function(dateStr) {
    if (!dateStr) return;
    const statModal = document.getElementById('missedStatListModal');
    if (statModal) statModal.style.display = 'none';
    const modal = document.getElementById('missedClassesModal');
    if (modal) modal.style.display = 'none';

    const attTabEl = document.getElementById('attendance');
    const isHidden = attTabEl && (
        getComputedStyle(attTabEl).display === 'none' ||
        (attTabEl.classList.contains('tab-content') && !attTabEl.classList.contains('active'))
    );
    if (isHidden) {
        const navBtn = Array.from(document.querySelectorAll('button, a, li, div.nav-item, div.tab-btn')).find(el => {
            const oc = el.getAttribute('onclick') || '';
            const dt = el.getAttribute('data-tab') || '';
            return dt === 'attendance' ||
                   /(openTab|switchTab|showTab|changeTab|openPage|showSection|navigate)\s*\([^)]*['"]attendance['"]/i.test(oc);
        });
        if (navBtn) {
            navBtn.click();
        } else if (attTabEl) {
            attTabEl.style.display = 'block';
        }
    }

    setTimeout(() => {
        const attDateInput = document.getElementById('attendanceDate');
        if (attDateInput) {
            attDateInput.value = dateStr;
            if (typeof renderAttendance === 'function') renderAttendance();
            attDateInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, 120);
};

window.openStudentFromMissedModal = function(studentId) {
    if (typeof showStudentDetails === 'function') {
        showStudentDetails(Number(studentId));
        setTimeout(() => {
            const profileModal = document.getElementById('studentDetailsModal');
            if (profileModal) profileModal.style.zIndex = '1000001';
        }, 50);
    }
};

window.callStudentFromMissed = function(studentId) {
    const fn = typeof window.callStudent === 'function'
        ? window.callStudent
        : (typeof callStudent === 'function' ? callStudent : null);
    if (fn) {
        fn(studentId);
        setTimeout(() => {
            const swalC = (typeof Swal !== 'undefined' && Swal.getContainer) ? Swal.getContainer() : null;
            if (swalC) swalC.style.zIndex = '1000005';
        }, 20);
    }
};

window.openMissedStatPopup = function(dateStr, type) {
    if (!dateStr) return;
    const data = getMissedDataForDate(dateStr);

    const statusOrder = { present: 1, noteOnly: 2, absent: 3, unmarked: 4 };
    const config = {
        scheduled: {
            title: 'Scheduled Students',
            color: 'var(--primary, #4f46e5)',
            icon: 'fa-users',
            list: [...(data.scheduled || [])].sort((a, b) => (statusOrder[a.status] || 9) - (statusOrder[b.status] || 9))
        },
        present: {
            title: 'Present Students',
            color: 'var(--success, #10b981)',
            icon: 'fa-user-check',
            list: data.present || []
        },
        absent: {
            title: 'Absent Students',
            color: 'var(--danger, #ef4444)',
            icon: 'fa-user-times',
            list: data.absent || []
        },
        unmarked: {
            title: 'Unmarked Students',
            color: '#d97706',
            icon: 'fa-user-clock',
            list: data.unmarked || []
        },
        noteOnly: {
            title: 'Note Only Students',
            color: '#0ea5e9',
            icon: 'fa-sticky-note',
            list: data.noteOnly || []
        }
    };

    const selected = config[type];
    if (!selected) return;

    let modal = document.getElementById('missedStatListModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'missedStatListModal';
        modal.style.cssText = 'display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.78); z-index:1000000; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; backdrop-filter:blur(3px);';

        modal.innerHTML = `
            <div style="background:var(--bg-card, #ffffff); color:var(--text-main, #111827); width:100%; max-width:480px; max-height:85vh; border-radius:16px; border:1px solid var(--border-color, #cbd5e1); box-shadow:0 18px 45px rgba(0,0,0,0.4); display:flex; flex-direction:column; overflow:hidden; font-family:'Poppins', sans-serif;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:13px 15px; border-bottom:1px solid var(--border-color, #cbd5e1); background:var(--bg-card, #ffffff);">
                    <div id="missedStatModalTitle" style="font-size:15px; font-weight:900; display:flex; align-items:center; gap:7px; min-width:0;"></div>
                    <button type="button" onclick="document.getElementById('missedStatListModal').style.display='none'" style="background:#ef4444; color:#fff; border:none; padding:6px 12px; border-radius:8px; font-size:12px; font-weight:800; cursor:pointer; flex-shrink:0;">
                        <i class="fas fa-times"></i> Close
                    </button>
                </div>
                <div id="missedStatModalSub" style="padding:8px 15px; font-size:11.5px; font-weight:700; color:var(--text-muted, #64748b); background:var(--bg-body, #f8fafc); border-bottom:1px dashed var(--border-color, #cbd5e1); text-align:center;"></div>
                <div id="missedStatModalBody" style="padding:12px 14px; overflow-y:auto; flex:1; background:var(--bg-input, #f1f5f9);"></div>
            </div>
        `;

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.style.display = 'none';
        });

        document.body.appendChild(modal);
    }

    const titleEl = document.getElementById('missedStatModalTitle');
    const subEl = document.getElementById('missedStatModalSub');
    const bodyEl = document.getElementById('missedStatModalBody');

    titleEl.innerHTML = `<i class="fas ${selected.icon}" style="color:${selected.color};"></i> <span style="color:${selected.color};">${selected.title} (${selected.list.length})</span>`;
    subEl.innerHTML = `<i class="far fa-calendar-alt"></i> ${missedFormatDateIN(dateStr)} (${data.dayName})`;

    if (selected.list.length === 0) {
        bodyEl.innerHTML = `<div style="text-align:center; padding:26px 12px; background:var(--bg-card, #ffffff); border-radius:12px; border:1px dashed var(--border-color, #cbd5e1); color:var(--text-muted, #64748b); font-size:13px; font-weight:700;">এই তালিকায় কোনো স্টুডেন্ট নেই।</div>`;
    } else {
        bodyEl.innerHTML = selected.list.map(item => buildMissedStudentCardHtml(item, dateStr)).join('');
    }

    modal.style.display = 'flex';
};

window.sendMissedClassMsg = function(type, studentId, dateStr, msgStatus = 'missed') {
    const studentList = (typeof students !== 'undefined' && Array.isArray(students)) ? students : [];
    const student = studentList.find(s => String(s.id) === String(studentId));
    if (!student) return;
    const dt = missedParseLocalYMD(dateStr);
    const formattedDate = missedFormatDateIN(dateStr);
    const dayName = dt ? window.MISSED_WEEKDAYS[dt.getDay()] : '';
    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';
    const myName = typeof MY_NAME !== 'undefined' ? MY_NAME : 'Srikanta Banerjee';
    const subj = student.class || 'Music';

    let msgBody = '';
    if (msgStatus === 'present') {
        msgBody = `Hello ${student.name},\n\nThank you for attending your ${subj} class on ${dayName} (${formattedDate}).\n\nRegards,\n${myName}\n(${instName})`;
    } else if (msgStatus === 'noteOnly') {
        const rawEntry = (typeof attendance !== 'undefined' && attendance && attendance[dateStr]) ? attendance[dateStr][studentId] : null;
        const entryNote = (rawEntry && typeof rawEntry === 'object' && rawEntry.note) ? String(rawEntry.note).trim() : '';
        msgBody = `Hello ${student.name},\n\nRegarding your ${subj} class on ${dayName} (${formattedDate}):\n${entryNote ? entryNote + '\n\n' : '\n'}Regards,\n${myName}\n(${instName})`;
    } else {
        msgBody = `Hello ${student.name},\n\nWe noticed you missed your ${subj} class on ${dayName} (${formattedDate}). Please let us know if everything is alright and when you will attend your next class.\n\nRegards,\n${myName}\n(${instName})`;
    }

    if (typeof window.choosePhoneAndSend === 'function') {
        window.choosePhoneAndSend(student, type, msgBody);
        setTimeout(() => {
            const swalC = (typeof Swal !== 'undefined' && Swal.getContainer) ? Swal.getContainer() : null;
            if (swalC) swalC.style.zIndex = '1000005';
        }, 20);
    } else {
        const phone = student.phone || student.altPhone || '';
        if (!phone) {
            if (typeof Swal !== 'undefined') Swal.fire('Error', 'Phone number not found!', 'error');
            else alert('Phone number not found!');
            return;
        }
        let cleanPhone = String(phone).replace(/[^0-9]/g, '');
        if (type === 'wa') {
            if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
            window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msgBody)}`, '_blank');
        } else {
            window.open(`sms:${phone}?body=${encodeURIComponent(msgBody)}`, '_self');
        }
    }
};

if (!window.__missedBtnTimerInit) {
    window.__missedBtnTimerInit = true;
    const scheduleInject = () => {
        setTimeout(window.injectMissedClassButton, 300);
        setTimeout(window.injectMissedClassButton, 1000);
        setTimeout(window.injectMissedClassButton, 2200);
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleInject);
    } else {
        scheduleInject();
    }
}
// 🟠 আগের মাস/বছরের সমস্ত Old Dues খুঁজে বের করার ফাংশন
window.getOldSalesDues = function() {
    if (typeof salesDataArray === 'undefined' || !Array.isArray(salesDataArray)) return [];
    
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth(); // 0 = Jan, 11 = Dec

    return salesDataArray.filter(sale => {
        const dueAmt = sale.due !== undefined ? Number(sale.due) : (Number(sale.price || 0) - Number(sale.paid || 0));
        if (dueAmt <= 0) return false;

        const d = new Date(sale.date);
        if (isNaN(d)) return false;

        // বর্তমান মাসের আগের যেকোনো মাস বা বছরের বকেয়া
        return d.getFullYear() < curYear || (d.getFullYear() === curYear && d.getMonth() < curMonth);
    }).sort((a, b) => new Date(a.date) - new Date(b.date)); // সবচেয়ে পুরোনো বাকি আগে দেখাবে
};

// 🟠 ১. আগের মাস/বছরের সমস্ত Old Dues খুঁজে বের করার ফাংশন
window.getOldSalesDues = function() {
    if (typeof salesDataArray === 'undefined' || !Array.isArray(salesDataArray)) return [];

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    return salesDataArray.filter(sale => {
        const dueAmt = sale.due !== undefined ? Number(sale.due) : (Number(sale.price || 0) - Number(sale.paid || 0));
        if (dueAmt <= 0) return false;

        const d = new Date(sale.date);
        if (isNaN(d)) return false;

        return d.getFullYear() < curYear || (d.getFullYear() === curYear && d.getMonth() < curMonth);
    }).sort((a, b) => new Date(a.date) - new Date(b.date));
};

// 🟠 ২. Old Dues ব্যানার আপডেট করার ফাংশন
window.updateOldDuesBanner = function() {
    const banner = document.getElementById('oldDuesBanner');
    const badge = document.getElementById('oldDuesBadge');
    if (!banner || !badge) return;

    const oldDues = window.getOldSalesDues();
    if (oldDues.length > 0) {
        const totalOldDue = oldDues.reduce((sum, s) => {
            const d = s.due !== undefined ? Number(s.due) : (Number(s.price || 0) - Number(s.paid || 0));
            return sum + d;
        }, 0);
        badge.innerText = `${oldDues.length} Dues (₹${totalOldDue})`;
        banner.style.display = 'flex';
    } else {
        banner.style.display = 'none';
    }
};

// 🟠 ৩. Old Dues পপ-আপ দেখানোর ফাংশন (Pay + WhatsApp + SMS সহ)
window.showOldDuesModal = function() {
    const oldDues = window.getOldSalesDues();
    if (oldDues.length === 0) {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'No Old Dues Pending!', showConfirmButton: false, timer: 1800 });
        return;
    }

    let totalOldDue = 0;
    const listHtml = oldDues.map(sale => {
        const dueAmt = sale.due !== undefined ? Number(sale.due) : (Number(sale.price || 0) - Number(sale.paid || 0));
        totalOldDue += dueAmt;

        const studentObj = (typeof students !== 'undefined') ? students.find(st => String(st.id) === String(sale.studentId)) : null;
        const displayName = sale.studentName || (studentObj ? studentObj.name : 'Guest Customer');
        const itemsText = (sale.cart && sale.cart.length > 0)
            ? sale.cart.map(c => `${c.name} (x${c.qty})`).join(', ')
            : (sale.item || 'Accessory');

        const dObj = new Date(sale.date);
        const dateStr = isNaN(dObj) ? (sale.date || '') : dObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

        return `
            <div style="text-align: left; padding: 12px; margin-bottom: 10px; border-radius: 10px; background: var(--bg-input); border: 1px solid var(--border-color); border-left: 4px solid #f59e0b;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <strong style="font-size: 14px; color: var(--text-main);">${displayName}</strong>
                    <span style="font-size: 11px; color: var(--text-muted); font-weight: 600;">📅 ${dateStr}</span>
                </div>
                <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 8px;">${itemsText}</div>
                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px; margin-bottom: 10px;">
                    <span>Total: <b>₹${sale.price}</b> | Paid: <b style="color: #10b981;">₹${sale.paid || 0}</b></span>
                    <span style="color: #ef4444; font-weight: 800;">Due: ₹${dueAmt}</span>
                </div>
                <button onclick="window.openOldDuePayModal('${sale.id}')" style="width: 100%; background: #10b981; color: white; border: none; padding: 9px; border-radius: 8px; font-size: 13px; font-weight: bold; cursor: pointer; margin-bottom: 7px;">
                    <i class="fas fa-rupee-sign"></i> Pay Due (₹${dueAmt})
                </button>
                <div style="display: flex; gap: 8px;">
                    <button onclick="window.sendOldDueMsg('wa', '${sale.id}')" style="flex: 1; background: #25D366; color: white; border: none; padding: 8px; border-radius: 7px; font-size: 12px; font-weight: bold; cursor: pointer;">
                        <i class="fab fa-whatsapp"></i> WhatsApp
                    </button>
                    <button onclick="window.sendOldDueMsg('sms', '${sale.id}')" style="flex: 1; background: #f59e0b; color: white; border: none; padding: 8px; border-radius: 7px; font-size: 12px; font-weight: bold; cursor: pointer;">
                        <i class="fas fa-sms"></i> SMS
                    </button>
                </div>
            </div>
        `;
    }).join('');

    Swal.fire({
        title: `Old Dues (₹${totalOldDue})`,
        html: `<div style="max-height: 60vh; overflow-y: auto; padding-right: 4px;">${listHtml}</div>`,
        confirmButtonText: 'Close',
        confirmButtonColor: '#ef4444',
        showCloseButton: true
    });
};

// 🟠 ৪. Old Due থেকে সরাসরি WhatsApp বা SMS পাঠানোর ফাংশন (সব নম্বরের জন্য কাজ করবে)
window.sendOldDueMsg = function(type, saleId, paidNowAmt = 0) {
    const sale = salesDataArray.find(s => String(s.id) === String(saleId));
    if (!sale) {
        Swal.fire('Error', 'Sale record not found!', 'error');
        return;
    }

    const isGuest = !sale.studentId || String(sale.studentId) === '0' || sale.studentId === 'guest';
    const studentObj = (!isGuest && typeof students !== 'undefined')
        ? students.find(st => String(st.id) === String(sale.studentId))
        : null;

    const customerName = sale.studentName || (studentObj ? studentObj.name : 'Customer');
    const itemsText = (sale.cart && sale.cart.length > 0)
        ? sale.cart.map(c => `${c.name} (x${c.qty})`).join(', ')
        : (sale.item || 'Accessories');

    const totalAmt = Number(sale.price || 0);
    const totalPaid = Number(sale.paid || 0);
    const dueAmt = sale.due !== undefined ? Number(sale.due) : (totalAmt - totalPaid);
    const dObj = new Date(sale.date);
    const dateStr = isNaN(dObj) ? (sale.date || '') : dObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';

    let msgBody = '';
    if (paidNowAmt > 0) {
        const lastPay = (sale.paymentHistory && sale.paymentHistory.length > 0)
            ? sale.paymentHistory[sale.paymentHistory.length - 1]
            : {};
        const payMode = lastPay.mode || sale.paymentMode || 'Cash';
        const payTxn = lastPay.txnId || lastPay.note || '';
        const txnLine = payTxn ? `\nTxn ID / Note: ${payTxn}` : '';

        // পেমেন্ট জমা নেওয়ার পরের কনফার্মেশন মেসেজ
        msgBody = `Dear ${customerName},\n\nPayment of ₹${paidNowAmt} (${payMode}) has been received for your accessories (${itemsText}, Date: ${dateStr}).${txnLine}\nTotal Bill: ₹${totalAmt}\nTotal Paid: ₹${totalPaid}\n${dueAmt > 0 ? `Remaining Due: ₹${dueAmt}` : 'Status: Fully Paid'}\n\nThank you!\nSrikanta Banerjee\n(${instName})`;
    } else {
        // Old Due রিমাইন্ডার মেসেজ
        msgBody = `Dear ${customerName},\n\nThis is a friendly reminder that ₹${dueAmt} is pending for your accessories purchase (${itemsText}) on ${dateStr}.\nTotal Bill: ₹${totalAmt} | Paid: ₹${totalPaid} | Due: ₹${dueAmt}\n\nPlease clear the due amount at your earliest convenience. Thank you.\n\nRegards,\nSrikanta Banerjee\n(${instName})`;
    }

    // স্টুডেন্টের ২টি ফোন নম্বর থাকলে সিলেক্ট করার পপ-আপ দেখাবে
    if (studentObj && studentObj.phone && studentObj.altPhone && typeof window.choosePhoneAndSend === 'function') {
        window.choosePhoneAndSend(studentObj, type, msgBody);
        return;
    }

    const rawPhone = studentObj
        ? (studentObj.phone || studentObj.altPhone || '')
        : (sale.guestPhone || sale.phone || '');

    const cleanDigits = String(rawPhone).replace(/[^0-9]/g, '');
    if (!cleanDigits) {
        Swal.fire('Error', 'Customer phone number is missing!', 'error');
        return;
    }

    if (type === 'wa') {
        const waPhone = cleanDigits.length === 10 ? '91' + cleanDigits : cleanDigits;
        window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msgBody)}`, '_blank');
    } else if (type === 'sms') {
        window.open(`sms:${cleanDigits}?body=${encodeURIComponent(msgBody)}`, '_self');
    }
};

// 🟠 ৫. Old Due পপ-আপ থেকে পেমেন্ট নেওয়ার মোডাল
window.openOldDuePayModal = async function(saleId) {
    const saleIndex = salesDataArray.findIndex(s => String(s.id) === String(saleId));
    if (saleIndex === -1) {
        Swal.fire('Error', 'Sale record not found!', 'error');
        return;
    }

    const sale = salesDataArray[saleIndex];
    const totalAmt = Number(sale.price || 0);
    const prevPaid = Number(sale.paid || 0);
    const currentDue = sale.due !== undefined ? Number(sale.due) : (totalAmt - prevPaid);

    const itemsText = (sale.cart && sale.cart.length > 0)
        ? sale.cart.map(c => `${c.name} (x${c.qty})`).join(', ')
        : (sale.item || 'Accessory');

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const { value: payData, isConfirmed } = await Swal.fire({
        title: 'Pay Old Due',
        html: `
            <div style="text-align:left; font-size:13px; background:var(--bg-input); padding:12px; border-radius:10px; border:1px dashed var(--border-color); margin-bottom:12px;">
                <div><strong>Customer:</strong> <span style="color:var(--primary); font-weight:700;">${sale.studentName || 'Guest Customer'}</span></div>
                <div style="margin-top:3px;"><strong>Items:</strong> ${itemsText}</div>
                <div style="margin-top:3px;"><strong>Total:</strong> ₹${totalAmt} | <strong style="color:#10b981;">Paid:</strong> ₹${prevPaid}</div>
                <div id="oldDueLivePreview" style="margin-top:8px; padding-top:8px; border-top:1px dashed var(--border-color); font-size:15px; font-weight:800; color:#10b981;">
                    Status: Fully Paid (₹0 Due)
                </div>
            </div>

            <div style="text-align:left; display:flex; flex-direction:column; gap:10px;">
                <div>
                    <label style="font-size:12px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">Amount Paying Now (₹)</label>
                    <input type="number" id="oldDuePayAmt" value="${currentDue}" min="1" oninput="window.updateOldDuePayPreview(${currentDue}, this.value)" style="width:100%; padding:10px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-input); color:var(--text-main); font-size:16px; font-weight:800; box-sizing:border-box;">
                </div>

                <div style="display:flex; gap:8px;">
                    <div style="flex:1;">
                        <label style="font-size:12px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">Payment Date</label>
                        <input type="date" id="oldDuePayDate" value="${todayStr}" style="width:100%; padding:10px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-input); color:var(--text-main); font-size:13px; box-sizing:border-box;">
                    </div>
                    <div style="flex:1;">
                        <label style="font-size:12px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">Mode</label>
                        <select id="oldDuePayMode" style="width:100%; padding:10px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-input); color:var(--text-main); font-size:13px; box-sizing:border-box;">
                            <option value="Cash">Cash</option>
                            <option value="Online">Online / UPI</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label style="font-size:12px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">Txn ID / Note (Optional)</label>
                    <input type="text" id="oldDuePayNote" placeholder="Optional Txn ID or note..." style="width:100%; padding:10px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-input); color:var(--text-main); font-size:13px; box-sizing:border-box;">
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Confirm Payment',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#ef4444',
        allowOutsideClick: false,
        preConfirm: () => {
            const amt = parseFloat(document.getElementById('oldDuePayAmt').value);
            const dateVal = document.getElementById('oldDuePayDate').value || todayStr;
            const modeVal = document.getElementById('oldDuePayMode').value || 'Cash';
            const noteVal = document.getElementById('oldDuePayNote').value.trim();

            if (isNaN(amt) || amt <= 0) {
                Swal.showValidationMessage('Please enter a valid amount!');
                return false;
            }
            return { amt, dateVal, modeVal, noteVal };
        }
    });

    if (!isConfirmed || !payData) return;

    // আগের পেমেন্ট হিস্ট্রি না থাকলে সেটা সুরক্ষিত রাখা
    if (!Array.isArray(sale.paymentHistory) || sale.paymentHistory.length === 0) {
        sale.paymentHistory = prevPaid > 0 ? [{
            date: sale.date || todayStr,
            amount: prevPaid,
            mode: sale.paymentMode || sale.paymentMethod || 'Cash',
            method: sale.paymentMode || sale.paymentMethod || 'Cash',
            txnId: sale.txnNote || '',
            note: sale.txnNote || ''
        }] : [];
    }

    const timeNow = new Date().toTimeString().slice(0, 8);
    const fullDateIso = `${payData.dateVal}T${timeNow}`;

    sale.paymentHistory.push({
        date: fullDateIso,
        amount: payData.amt,
        mode: payData.modeVal,
        method: payData.modeVal,
        txnId: payData.noteVal,
        note: payData.noteVal
    });

    sale.paid = prevPaid + payData.amt;
    sale.due = totalAmt - sale.paid;
    const isGuestSale = !sale.studentId || String(sale.studentId) === '0' || sale.studentId === 'guest';
if (!isGuestSale && typeof window.addAccessoryDueToStudent === 'function') {
    window.addAccessoryDueToStudent(sale.studentId, parseInt(sale.id), itemsText, sale.due);
}
    sale.paymentMode = payData.modeVal;
    sale.paymentMethod = payData.modeVal;

    // ডেটাবেস ও UI আপডেট
    const saleYear = new Date(sale.date).getFullYear();
    if (typeof window.syncSalesToFirebase === 'function') {
        if (!isNaN(saleYear)) window.syncSalesToFirebase(saleYear);
        else window.syncSalesToFirebase();
    }
    if (typeof window.renderSalesUI === 'function') window.renderSalesUI();
    window.updateOldDuesBanner();

    const remainingOldDues = window.getOldSalesDues().length;
    const backBtnHtml = remainingOldDues > 0
        ? `<button onclick="window.showOldDuesModal()" style="width:100%; margin-top:10px; background:#f59e0b; color:#fff; border:none; padding:10px; border-radius:8px; font-weight:bold; cursor:pointer;"><i class="fas fa-arrow-left"></i> Back to Old Dues (${remainingOldDues})</button>`
        : '';

    const receiptBtnHtml = (typeof window.generateSalePDF === 'function')
        ? `<button class="btn-like btn-receipt" style="padding:10px 6px; flex:1; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="window.openOldDueReceiptPDF('${sale.id}')"><i class="fas fa-file-pdf"></i> Receipt</button>`
        : '';

    const txnBadgeHtml = payData.noteVal
        ? `<div style="margin-top:6px; font-size:12px; color:#4f46e5; font-weight:700; background:rgba(79,70,229,0.08); display:inline-block; padding:4px 10px; border-radius:6px; border:1px dashed #6366f1;"><i class="fas fa-hashtag"></i> Txn / Note: ${payData.noteVal}</div>`
        : '';

    Swal.fire({
        title: 'Payment Saved!',
        html: `
            <p style="font-size:14px; margin-bottom:14px;">₹${payData.amt} (<b>${payData.modeVal}</b>) received from <b>${sale.studentName || 'Customer'}</b>.${txnBadgeHtml ? '<br>' + txnBadgeHtml : ''}</p>
            <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:nowrap;">
                ${receiptBtnHtml}
                <button class="btn-like btn-whatsapp" style="padding:10px 8px; flex:1.35; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="window.sendOldDueMsg('wa', '${sale.id}', ${payData.amt})"><i class="fab fa-whatsapp"></i> WhatsApp</button>
                <button class="btn-like btn-sms" style="padding:10px 6px; flex:0.85; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="window.sendOldDueMsg('sms', '${sale.id}', ${payData.amt})"><i class="fas fa-sms"></i> SMS</button>
            </div>
            ${backBtnHtml}
        `,
        icon: 'success',
        confirmButtonText: 'Close',
        confirmButtonColor: '#ef4444',
        allowOutsideClick: false,
        allowEscapeKey: false
    });
};

// 🟠 ৬. Pay পপ-আপে লাইভ Remaining Due / Return Change দেখানোর ফাংশন
window.updateOldDuePayPreview = function(originalDue, val) {
    const amt = parseFloat(val) || 0;
    const rem = originalDue - amt;
    const el = document.getElementById('oldDueLivePreview');
    if (!el) return;

    if (rem > 0) {
        el.innerHTML = `Remaining Due: <span style="color:#ef4444;">₹${rem}</span>`;
    } else if (rem < 0) {
        el.innerHTML = `Return Change: <span style="color:#f59e0b;">₹${Math.abs(rem)}</span>`;
    } else {
        el.innerHTML = `Status: <span style="color:#10b981;">Fully Paid (₹0 Due)</span>`;
    }
};

// 🟠 ৭. পেমেন্টের পর নিরাপদে PDF রিসিট ওপেন করার ফাংশন
window.openOldDueReceiptPDF = function(saleId) {
    const sale = salesDataArray.find(s => String(s.id) === String(saleId));
    if (!sale || typeof window.generateSalePDF !== 'function') return;

    const isGuest = !sale.studentId || String(sale.studentId) === '0' || sale.studentId === 'guest';
    const pdfStudentData = isGuest
        ? { name: sale.studentName || 'Guest Customer', phone: sale.guestPhone || '', class: 'Guest Customer' }
        : students.find(st => String(st.id) === String(sale.studentId));

    Swal.close();
    setTimeout(() => window.generateSalePDF(sale, pdfStudentData), 250);
};
// 🟢 ১. Checkout করার পর Receipt, WhatsApp ও SMS পপ-আপ (Close না করলে বন্ধ হবে না)
window.showSaleCheckoutPopup = function(saleId) {
    const sale = salesDataArray.find(s => String(s.id) === String(saleId));
    if (!sale) return;

    const totalAmt = Number(sale.price || 0);
    const paidAmt = Number(sale.paid || 0);
    const dueAmt = sale.due !== undefined ? Number(sale.due) : (totalAmt - paidAmt);
    const itemsText = (sale.cart && sale.cart.length > 0)
        ? sale.cart.map(c => `${c.name} (x${c.qty})`).join(', ')
        : (sale.item || 'Accessories');

    const statusLine = dueAmt > 0
        ? `<span style="color:#ef4444; font-weight:800;">Due: ₹${dueAmt}</span>`
        : `<span style="color:#10b981; font-weight:800;">Fully Paid</span>`;

    Swal.fire({
        title: 'Sale Completed!',
        html: `
            <p style="font-size:13.5px; margin-bottom:10px; line-height:1.5;">
                <b>${sale.studentName || 'Customer'}</b> — ${itemsText}<br>
                Total: <b>₹${totalAmt}</b> | Paid: <b style="color:#10b981;">₹${paidAmt}</b> | ${statusLine}
            </p>
            <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:nowrap;">
                <button class="btn-like btn-receipt" style="padding:10px 6px; flex:1; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="window.openCheckoutReceiptPDF('${sale.id}')">
                    <i class="fas fa-file-pdf"></i> Receipt
                </button>
                <button class="btn-like btn-whatsapp" style="padding:10px 8px; flex:1.35; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="window.sendCheckoutSaleMsg('wa', '${sale.id}')">
                    <i class="fab fa-whatsapp"></i> WhatsApp
                </button>
                <button class="btn-like btn-sms" style="padding:10px 6px; flex:0.85; white-space:nowrap; font-size:12.5px; display:inline-flex; align-items:center; justify-content:center; gap:4px;" onclick="window.sendCheckoutSaleMsg('sms', '${sale.id}')">
                    <i class="fas fa-sms"></i> SMS
                </button>
            </div>
            <div id="checkoutPhonePicker" style="margin-top:10px;"></div>
        `,
        icon: 'success',
        confirmButtonText: 'Close',
        confirmButtonColor: '#ef4444',
        allowOutsideClick: false,
        allowEscapeKey: false
    });
};

// 🟢 ২. Receipt বাটনে ক্লিক করলে "Receipt Generated" পপ-আপ ওপেন হবে
window.openCheckoutReceiptPDF = function(saleId) {
    const sale = salesDataArray.find(s => String(s.id) === String(saleId));
    if (!sale || typeof window.generateSalePDF !== 'function') return;

    const isGuest = !sale.studentId || String(sale.studentId) === '0' || sale.studentId === 'guest';
    const pdfStudentData = isGuest
        ? { name: sale.studentName || 'Guest Customer', phone: sale.guestPhone || '', class: 'Guest Customer' }
        : students.find(st => String(st.id) === String(sale.studentId));

    window.generateSalePDF(sale, pdfStudentData);
};

// 🟢 ৩. WhatsApp ও SMS-এ রিসিট মেসেজ পাঠানো (পপ-আপ বন্ধ না করেই)
window.sendCheckoutSaleMsg = function(type, saleId, forcedPhone = '') {
    const sale = salesDataArray.find(s => String(s.id) === String(saleId));
    if (!sale) return;

    const picker = document.getElementById('checkoutPhonePicker');
    const isGuest = !sale.studentId || String(sale.studentId) === '0' || sale.studentId === 'guest';
    const studentObj = (!isGuest && typeof students !== 'undefined')
        ? students.find(st => String(st.id) === String(sale.studentId))
        : null;

    // ২টি নম্বর থাকলে পপ-আপ বন্ধ না করে নিচেই নম্বর সিলেক্ট করার বাটন দেখাবে
    if (!forcedPhone && studentObj && studentObj.phone && studentObj.altPhone && picker) {
        const label = type === 'wa' ? 'WhatsApp' : 'SMS';
        const btnBg = type === 'wa' ? '#25D366' : '#f59e0b';
        const p1 = String(studentObj.phone).replace(/'/g, '');
        const p2 = String(studentObj.altPhone).replace(/'/g, '');
        picker.innerHTML = `
            <div style="background:var(--bg-input); border:1px dashed var(--border-color); padding:10px; border-radius:10px; text-align:center;">
                <div style="font-size:12px; font-weight:700; color:var(--text-muted); margin-bottom:8px;">Select Number for ${label}:</div>
                <div style="display:flex; gap:8px;">
                    <button onclick="window.sendCheckoutSaleMsg('${type}', '${sale.id}', '${p1}')" style="flex:1; background:${btnBg}; color:#fff; border:none; padding:8px; border-radius:7px; font-size:12px; font-weight:700; cursor:pointer;">Primary: ${p1}</button>
                    <button onclick="window.sendCheckoutSaleMsg('${type}', '${sale.id}', '${p2}')" style="flex:1; background:${btnBg}; color:#fff; border:none; padding:8px; border-radius:7px; font-size:12px; font-weight:700; cursor:pointer;">Alt: ${p2}</button>
                </div>
            </div>
        `;
        return;
    }

    const rawPhone = forcedPhone
        || (studentObj ? (studentObj.phone || studentObj.altPhone || '') : '')
        || sale.guestPhone || sale.phone || '';

    const cleanDigits = String(rawPhone).replace(/[^0-9]/g, '');
    if (!cleanDigits) {
        if (picker) {
            picker.innerHTML = `<div style="color:#ef4444; font-size:12px; font-weight:700;">Customer phone number is missing!</div>`;
        }
        return;
    }

    const customerName = sale.studentName || (studentObj ? studentObj.name : 'Customer');
    const itemsText = (sale.cart && sale.cart.length > 0)
        ? sale.cart.map(c => `${c.name} (x${c.qty})`).join(', ')
        : (sale.item || 'Accessories');

    const totalAmt = Number(sale.price || 0);
    const paidAmt = Number(sale.paid || 0);
    const dueAmt = sale.due !== undefined ? Number(sale.due) : (totalAmt - paidAmt);
    const discAmt = Number(sale.discount || 0);
    const mode = (paidAmt > 0) ? (sale.paymentMode || sale.paymentMethod || 'Cash') : '';
    const modeText = mode ? ` (${mode})` : '';
    const txnNote = sale.txnNote || sale.transactionId || '';

    const dObj = new Date(sale.date);
    const dateStr = isNaN(dObj) ? (sale.date || '') : dObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const instName = typeof INSTITUTE_NAME !== 'undefined' ? INSTITUTE_NAME : 'Music Classes';

    let msgBody = `Dear ${customerName},\n\nThank you for your purchase!\n\n*Purchase Receipt*\nDate: ${dateStr}\nItems: ${itemsText}\n`;
    if (discAmt > 0) msgBody += `Discount: ₹${discAmt}\n`;
    msgBody += `Total Amount: ₹${totalAmt}\nPaid Amount: ₹${paidAmt}${modeText}\n`;
    msgBody += dueAmt > 0 ? `Due Amount: ₹${dueAmt}\n` : `Status: Fully Paid\n`;
    if (txnNote) msgBody += `Note / Txn ID: ${txnNote}\n`;
    msgBody += `\nRegards,\nSrikanta Banerjee\n(${instName})`;

    if (picker) picker.innerHTML = '';

    if (type === 'wa') {
        const waPhone = cleanDigits.length === 10 ? '91' + cleanDigits : cleanDigits;
        window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msgBody)}`, '_blank');
    } else if (type === 'sms') {
        window.open(`sms:${cleanDigits}?body=${encodeURIComponent(msgBody)}`, '_self');
    }
};
// 🟢 Timetable বা Photo List থেকে Student Profile ওপেন করা (যাতে পপ-আপের ওপরেই খোলে এবং Timetable বন্ধ না হয়)
window.openStudentProfileFromTimetable = function(studentId) {
    if (typeof showStudentDetails === 'function') {
        showStudentDetails(studentId);
        // Student Profile মোডালটিকে সবার ওপরে (z-index) নিয়ে আসা
        const nameEl = document.getElementById('modalStudentName');
        if (nameEl) {
            const profileModal = nameEl.closest('.modal') || nameEl.closest('[id*="Modal"]') || nameEl.parentElement.parentElement;
            if (profileModal) {
                profileModal.style.zIndex = '99999';
            }
        }
    }
};

// 🟢 Green Circle: নির্দিষ্ট দিনের সব স্টুডেন্টের ছবি-সহ লিস্ট পপ-আপ
window.openDayStudentsPhotoPopup = function(day) {
    const activeStudents = students.filter(s =>
        typeof isStudentCurrentlyActive === 'function' ? isStudentCurrentlyActive(s) : true
    );
    const dayStudents = activeStudents
        .filter(s => (s.class_day || '').trim().toLowerCase() === day.toLowerCase())
        .sort((a, b) => (a.class_time || '').localeCompare(b.class_time || ''));

    if (dayStudents.length === 0) return;

    // আগের ওভারলে থাকলে মুছে নতুন করে তৈরি
    const existing = document.getElementById('timetableDayPhotoModal');
    if (existing) existing.remove();

    const cardsHtml = dayStudents.map(st => {
        const displayTime = (st.class_time && typeof formatTime12H === 'function')
            ? formatTime12H(st.class_time)
            : (st.class_time || 'Time Not Set');

        const photoHtml = st.photo
            ? `<img src="${st.photo}" alt="${st.name}" style="width: 48px; height: 48px; border-radius: 50%; object-fit: cover; border: 2px solid var(--primary); flex-shrink: 0;">`
            : `<div style="width: 48px; height: 48px; border-radius: 50%; background: var(--primary); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 18px; flex-shrink: 0;">${(st.name || '?').charAt(0).toUpperCase()}</div>`;

        return `
        <div onclick="window.openStudentProfileFromTimetable(${st.id})" style="display: flex; align-items: center; gap: 12px; background: var(--bg-input); border: 1px solid var(--border-color); border-radius: 12px; padding: 10px 12px; margin-bottom: 10px; cursor: pointer;">
            ${photoHtml}
            <div style="flex: 1; min-width: 0; text-align: left;">
                <div style="font-weight: 800; font-size: 14px; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${st.name}</div>
                <div style="font-size: 12px; color: var(--primary); font-weight: 600; margin-top: 2px;">🎵 ${st.class || 'Music Class'}</div>
                <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px;"><i class="far fa-clock"></i> ${displayTime}</div>
            </div>
            <i class="fas fa-chevron-right" style="color: var(--text-muted); font-size: 13px;"></i>
        </div>`;
    }).join('');

    const overlay = document.createElement('div');
    overlay.id = 'timetableDayPhotoModal';
    overlay.style.cssText = 'position: fixed; inset: 0; background: rgba(0, 0, 0, 0.72); z-index: 20000; display: flex; align-items: center; justify-content: center; padding: 14px; box-sizing: border-box;';

    overlay.innerHTML = `
        <div style="width: 100%; max-width: 420px; background: var(--bg-card); color: var(--text-main); border: 1px solid var(--border-color); border-radius: 16px; padding: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.4); box-sizing: border-box;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed var(--border-color); padding-bottom: 10px; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 17px; font-weight: 900; color: var(--primary);">
                    <i class="fas fa-users" style="margin-right: 6px;"></i>${day} (${dayStudents.length} Students)
                </h3>
                <button onclick="document.getElementById('timetableDayPhotoModal').remove()" style="background: rgba(239,68,68,0.15); color: #ef4444; border: none; width: 30px; height: 30px; border-radius: 50%; font-size: 16px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center;">&times;</button>
            </div>
            <div style="max-height: 62vh; overflow-y: auto; padding-right: 2px;">
                ${cardsHtml}
            </div>
            <div style="margin-top: 12px; text-align: center;">
                <button onclick="document.getElementById('timetableDayPhotoModal').remove()" style="background: #ef4444; color: #fff; border: none; padding: 9px 26px; border-radius: 8px; font-size: 14px; font-weight: 700; cursor: pointer;">Close</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
};

// 🟢 Weekly Batch Timetable Popup
window.openWeeklyTimetable = function() {
    const activeStudents = students.filter(s =>
        typeof isStudentCurrentlyActive === 'function' ? isStudentCurrentlyActive(s) : true
    );

    const daysOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const timetable = {};
    daysOrder.forEach(d => timetable[d] = {});
    const otherSlots = [];

    activeStudents.forEach(s => {
        const rawDay = (s.class_day || '').trim();
        const matchedDay = daysOrder.find(d => d.toLowerCase() === rawDay.toLowerCase());
        const timeKey = (s.class_time || 'Not Set').trim();

        if (matchedDay) {
            if (!timetable[matchedDay][timeKey]) {
                timetable[matchedDay][timeKey] = [];
            }
            timetable[matchedDay][timeKey].push(s);
        } else {
            otherSlots.push(s);
        }
    });

    let html = `<div style="max-height: 70vh; overflow-y: auto; text-align: left; padding: 4px;">`;

    daysOrder.forEach(day => {
        const timeSlots = Object.keys(timetable[day]).sort((a, b) => {
            if (a === 'Not Set') return 1;
            if (b === 'Not Set') return -1;
            return a.localeCompare(b);
        });

        let dayTotal = 0;
        timeSlots.forEach(t => dayTotal += timetable[day][t].length);

        const dayBadgeBg = dayTotal === 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(99, 102, 241, 0.15)';
        const dayBadgeColor = dayTotal === 0 ? '#10b981' : 'var(--primary)';
        const dayBadgeClick = dayTotal > 0 ? `onclick="window.openDayStudentsPhotoPopup('${day}')"` : '';
        const dayBadgeCursor = dayTotal > 0 ? 'cursor: pointer;' : '';

        html += `
        <div style="background: var(--bg-input); border: 1px solid var(--border-color); border-radius: 12px; padding: 12px; margin-bottom: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed var(--border-color); padding-bottom: 8px; margin-bottom: 8px;">
                <span style="font-weight: 800; font-size: 15px; color: var(--text-main);">
                    <i class="far fa-calendar-alt" style="color: var(--primary); margin-right: 6px;"></i>${day}
                </span>
                <span ${dayBadgeClick} style="background: ${dayBadgeBg}; color: ${dayBadgeColor}; padding: 4px 11px; border-radius: 20px; font-size: 12px; font-weight: 700; ${dayBadgeCursor}">
                    ${dayTotal === 0 ? 'Free Day' : `${dayTotal} Student${dayTotal > 1 ? 's' : ''}`}
                </span>
            </div>`;

        if (timeSlots.length === 0) {
            html += `<div style="font-size: 12px; color: var(--text-muted); font-style: italic;">No batch (blank for new batch)</div>`;
        } else {
            timeSlots.forEach(timeKey => {
                const slotStudents = timetable[day][timeKey];
                const count = slotStudents.length;
                const displayTime = (timeKey !== 'Not Set' && typeof formatTime12H === 'function')
                    ? formatTime12H(timeKey)
                    : timeKey;

                let countBg = 'rgba(16, 185, 129, 0.15)';
                let countColor = '#10b981';
                if (count >= 7) {
                    countBg = 'rgba(239, 68, 68, 0.15)';
                    countColor = '#ef4444';
                } else if (count >= 4) {
                    countBg = 'rgba(245, 158, 11, 0.15)';
                    countColor = '#f59e0b';
                }

                const studentListHtml = slotStudents.map(st =>
                    `<div onclick="window.openStudentProfileFromTimetable(${st.id})" style="display:flex; justify-content:space-between; align-items:center; padding: 7px 6px; border-bottom: 1px dotted var(--border-color); font-size: 12.5px; cursor: pointer; border-radius: 6px;">
                        <span style="color: var(--text-main); font-weight: 700;">• ${st.name}</span>
                        <span style="color: var(--text-muted); font-size: 11.5px;">${st.class || 'Music'} <i class="fas fa-chevron-right" style="font-size: 10px; margin-left: 4px; color: var(--primary);"></i></span>
                    </div>`
                ).join('');

                html += `
                <details style="background: var(--bg-body); border: 1px solid var(--border-color); border-radius: 8px; padding: 8px 10px; margin-bottom: 6px;">
                    <summary style="display: flex; justify-content: space-between; align-items: center; cursor: pointer; list-style: none; font-size: 13px; font-weight: 700; color: var(--text-main);">
                        <span><i class="far fa-clock" style="color: var(--primary); margin-right: 6px;"></i>${displayTime}</span>
                        <span style="background: ${countBg}; color: ${countColor}; padding: 2px 8px; border-radius: 12px; font-size: 11.5px; font-weight: 800;">
                            ${count} জন <i class="fas fa-chevron-down" style="font-size: 10px; margin-left: 3px;"></i>
                        </span>
                    </summary>
                    <div style="margin-top: 8px; padding-top: 6px; border-top: 1px solid var(--border-color);">
                        ${studentListHtml}
                    </div>
                </details>`;
            });
        }

        html += `</div>`;
    });

    if (otherSlots.length > 0) {
        const otherListHtml = otherSlots.map(st =>
            `<div onclick="window.openStudentProfileFromTimetable(${st.id})" style="font-size: 12px; color: var(--text-main); padding: 5px 0; cursor: pointer;">• ${st.name} (${st.class_day || 'No Day'} - ${st.class_time || 'No Time'})</div>`
        ).join('');

        html += `
        <div style="background: var(--bg-input); border: 1px solid var(--border-color); border-radius: 12px; padding: 12px; margin-bottom: 8px;">
            <div style="font-weight: 800; font-size: 14px; color: var(--warning); margin-bottom: 6px;">
                <i class="fas fa-exclamation-circle"></i> Other / Day Not Set (${otherSlots.length})
            </div>
            ${otherListHtml}
        </div>`;
    }

    html += `</div>`;

    Swal.fire({
        title: '<span style="color: var(--primary); font-weight: 900; font-size: 19px;"><i class="fas fa-calendar-week"></i> Weekly Batch Timetable</span>',
        html: html,
        showConfirmButton: true,
        confirmButtonText: 'Close',
        confirmButtonColor: '#ef4444',
        width: '95%',
        padding: '15px 10px',
        background: 'var(--bg-card)',
        color: 'var(--text-main)',
        allowOutsideClick: false,
        allowEscapeKey: false
    });
};
