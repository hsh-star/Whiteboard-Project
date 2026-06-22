const wrapper = document.getElementById('canvasWrapper');
const canvas = new fabric.Canvas('whiteboard', { 
    width: window.innerWidth, 
    height: window.innerHeight, 
    backgroundColor: '#ffffff', 
    isDrawingMode: true,
    allowTouchScrolling: false 
});

let currentGridType = 'plain';
let solidBgColor = '#ffffff';

function resizeCanvas() {
    canvas.setWidth(window.innerWidth);
    canvas.setHeight(window.innerHeight);
    canvas.renderAll();
}
window.addEventListener('resize', resizeCanvas);

// ================= التكبير والتصغير =================
function applyZoom(zoomFactor) {
    let center = canvas.getCenter();
    canvas.zoomToPoint({ x: center.left, y: center.top }, zoomFactor);
    canvas.requestRenderAll();
}
document.getElementById('zoomInBtn').addEventListener('click', () => { if(canvas.getZoom() < 5) applyZoom(canvas.getZoom() + 0.15); });
document.getElementById('zoomOutBtn').addEventListener('click', () => { if(canvas.getZoom() > 0.2) applyZoom(canvas.getZoom() - 0.15); });

// ================= أداة الحذف الذكية (✖) =================
const deleteIcon = "data:image/svg+xml,%3C%3Fxml version='1.0' encoding='utf-8'%3F%3E%3Csvg version='1.1' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='10' fill='%23e74c3c'/%3E%3Cpath d='M8 8l8 8M16 8l-8 8' stroke='%23fff' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E";
const delImg = document.createElement('img'); delImg.src = deleteIcon;
fabric.Object.prototype.controls.deleteControl = new fabric.Control({
    x: 0.5, y: -0.5, offsetY: -16, offsetX: 16, cursorStyle: 'pointer',
    mouseUpHandler: function(eventData, transform) { canvas.remove(transform.target); canvas.requestRenderAll(); saveHistory(); return true; },
    render: function(ctx, left, top, styleOverride, fabricObject) { const size = 24; ctx.save(); ctx.translate(left, top); ctx.drawImage(delImg, -size/2, -size/2, size, size); ctx.restore(); },
    cornerSize: 24
});

// ================= التراجع والإعادة =================
let undoStack = [], redoStack = [], isHistoryAction = false;
function saveHistory() {
    if(isHistoryAction) return; redoStack = []; if(undoStack.length > 25) undoStack.shift();
    undoStack.push(JSON.stringify(canvas.toJSON()));
}
canvas.on('object:added', () => { if(!isHistoryAction) saveHistory(); });
canvas.on('object:modified', () => { if(!isHistoryAction) saveHistory(); });

document.getElementById('undoBtn').addEventListener('click', () => {
    if(undoStack.length === 0) return; isHistoryAction = true; redoStack.push(JSON.stringify(canvas.toJSON()));
    canvas.loadFromJSON(undoStack.pop(), () => { canvas.renderAll(); isHistoryAction = false; });
});
document.getElementById('redoBtn').addEventListener('click', () => {
    if(redoStack.length === 0) return; isHistoryAction = true; undoStack.push(JSON.stringify(canvas.toJSON()));
    canvas.loadFromJSON(redoStack.pop(), () => { canvas.renderAll(); isHistoryAction = false; });
});

// ================= إدارة الأدوات =================
let currentTool = 'pen', brushColor = '#000000', brushSize = 4;

function updateBrush() {
    if(currentTool === 'eraser-normal') { 
        canvas.freeDrawingBrush.color = solidBgColor; 
        canvas.freeDrawingBrush.width = brushSize * 5; 
    } else { 
        canvas.freeDrawingBrush.color = brushColor; 
        canvas.freeDrawingBrush.width = brushSize; 
    }
}

function setTool(toolName) {
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    let btn = document.querySelector(`[data-tool="${toolName}"]`); if(btn) btn.classList.add('active');
    currentTool = toolName;
    
    if (currentTool === 'pen' || currentTool === 'eraser-normal' || currentTool === 'laser') {
        canvas.isDrawingMode = true; canvas.selection = false; canvas.defaultCursor = 'crosshair';
        canvas.forEachObject(obj => { obj.selectable = false; obj.evented = false; });
    } else if (currentTool === 'select') {
        canvas.isDrawingMode = false; canvas.selection = true; canvas.defaultCursor = 'default';
        canvas.forEachObject(obj => { obj.selectable = true; obj.evented = true; });
    } else if (currentTool === 'pan') {
        canvas.isDrawingMode = false; canvas.selection = false; canvas.defaultCursor = 'grab';
        canvas.forEachObject(obj => { obj.selectable = false; obj.evented = false; });
    } else {
        canvas.isDrawingMode = false; canvas.selection = false; canvas.defaultCursor = 'crosshair';
        canvas.forEachObject(obj => { obj.selectable = false; obj.evented = false; });
    }
    
    canvas.discardActiveObject(); canvas.requestRenderAll(); updateBrush();
}

document.querySelectorAll('.tool-btn').forEach(btn => btn.addEventListener('click', () => setTool(btn.getAttribute('data-tool'))));
document.querySelectorAll('#toolColors .color-circle, #customColor').forEach(el => {
    el.addEventListener('click', (e) => { document.querySelectorAll('#toolColors .color-circle').forEach(b => b.classList.remove('active-color')); if(e.target.classList.contains('color-circle')) e.target.classList.add('active-color'); brushColor = e.target.value || e.target.getAttribute('data-color'); if(currentTool !== 'eraser-normal') updateBrush(); });
    el.addEventListener('input', (e) => { brushColor = e.target.value; updateBrush(); });
});
document.getElementById('brushSize').addEventListener('input', (e) => { brushSize = parseInt(e.target.value); document.getElementById('sizeVal').innerText = brushSize; updateBrush(); });
document.getElementById('shapeSelector').addEventListener('change', () => setTool('shape'));

// ================= التفاعلات السريعة =================
document.querySelectorAll('.stamp-quick').forEach(btn => {
    btn.addEventListener('click', () => {
        let center = canvas.getCenter();
        let stamp = new fabric.Text(btn.getAttribute('data-val'), { left: center.left, top: center.top, fontFamily: 'Cairo', fill: '#e74c3c', fontSize: 60, fontWeight: 'bold' });
        canvas.add(stamp); setTool('select'); canvas.setActiveObject(stamp);
    });
});
document.querySelectorAll('.celebrate-quick').forEach(btn => {
    btn.addEventListener('click', () => { confetti({ particleCount: 150, spread: 80, origin: {y:0.6} }); });
});

// ================= التحريك والإدراج (الكود اللي كان ناقص) =================
let isDragging = false, lastPosX = 0, lastPosY = 0;

canvas.on('mouse:down', function(opt) {
    var e = opt.e; 
    var pointer = canvas.getPointer(e);
    
    if (currentTool === 'pan') {
        isDragging = true;
        canvas.defaultCursor = 'grabbing';
        lastPosX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
        lastPosY = e.clientY || (e.touches && e.touches[0].clientY) || 0;
    }
    else if (currentTool === 'text' && !opt.target) {
        let text = new fabric.IText('اكتب هنا', { left: pointer.x, top: pointer.y, fontFamily: 'Cairo', fill: brushColor, fontSize: brushSize * 6 });
        canvas.add(text); setTool('select'); canvas.setActiveObject(text);
    } 
    else if (currentTool === 'shape' && !opt.target) {
        const shapeType = document.getElementById('shapeSelector').value; let obj;
        if(shapeType === 'rect') obj = new fabric.Rect({ left: pointer.x, top: pointer.y, width: 120, height: 100, fill: 'transparent', stroke: brushColor, strokeWidth: brushSize });
        else if(shapeType === 'circle') obj = new fabric.Circle({ left: pointer.x, top: pointer.y, radius: 50, fill: 'transparent', stroke: brushColor, strokeWidth: brushSize });
        else if(shapeType === 'arrow') obj = new fabric.Text('➔', { left: pointer.x, top: pointer.y, fill: brushColor, fontSize: 60 });
        if(obj) { canvas.add(obj); setTool('select'); canvas.setActiveObject(obj); }
    }
});

canvas.on('mouse:move', function(opt) {
    if (isDragging && currentTool === 'pan') {
        var e = opt.e;
        var clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
        var clientY = e.clientY || (e.touches && e.touches[0].clientY) || 0;
        var vpt = canvas.viewportTransform;
        vpt[4] += clientX - lastPosX;
        vpt[5] += clientY - lastPosY;
        canvas.requestRenderAll();
        lastPosX = clientX;
        lastPosY = clientY;
    }
});

canvas.on('mouse:up', function() {
    if (isDragging && currentTool === 'pan') {
        isDragging = false;
        canvas.defaultCursor = 'grab';
        canvas.setViewportTransform(canvas.viewportTransform);
    }
});

// ليزر يختفي
canvas.on('path:created', function(opt) {
    if (currentTool === 'laser') {
        const path = opt.path; path.set({ stroke: '#ff0000', strokeWidth: 5, shadow: new fabric.Shadow({ color: 'red', blur: 10 }) });
        setTimeout(() => { fabric.util.animate({ startValue: 1, endValue: 0, duration: 500, onChange: function(v) { path.set('opacity', v); canvas.renderAll(); }, onComplete: function() { canvas.remove(path); } }); }, 1000);
    }
});

// ================= إيماءات الموبايل (الزوم بصباعين) =================
let isMultiTouch = false;
let initialDistance = 0, initialScale = 1;
let tfStartX = 0, tfStartY = 0;

wrapper.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
        isMultiTouch = true;
        canvas.isDrawingMode = false;
        let dx = e.touches[0].clientX - e.touches[1].clientX;
        let dy = e.touches[0].clientY - e.touches[1].clientY;
        initialDistance = Math.hypot(dx, dy);
        initialScale = canvas.getZoom();
        tfStartX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        tfStartY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    }
}, {passive: false});

wrapper.addEventListener('touchmove', (e) => {
    if (isMultiTouch && e.touches.length === 2) {
        e.preventDefault(); 
        let dx = e.touches[0].clientX - e.touches[1].clientX;
        let dy = e.touches[0].clientY - e.touches[1].clientY;
        let distance = Math.hypot(dx, dy);
        let scale = initialScale * (distance / initialDistance);
        let cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        let cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        canvas.zoomToPoint({ x: cx, y: cy }, scale);
        let vpt = canvas.viewportTransform;
        vpt[4] += cx - tfStartX;
        vpt[5] += cy - tfStartY;
        tfStartX = cx;
        tfStartY = cy;
        canvas.requestRenderAll();
    }
}, {passive: false});

wrapper.addEventListener('touchend', (e) => {
    if (isMultiTouch && e.touches.length < 2) {
        isMultiTouch = false;
        setTool(currentTool); 
    }
});

// ================= المسطرة للكمبيوتر (التحريك الذكي) =================
let isSpacePanning = false; let toolBeforeSpace = 'pen';
window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !isSpacePanning && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); isSpacePanning = true; toolBeforeSpace = currentTool; setTool('pan'); }});
window.addEventListener('keyup', (e) => { if (e.code === 'Space' && isSpacePanning) { e.preventDefault(); isSpacePanning = false; setTool(toolBeforeSpace); }});

// ================= تسجيل الـ MP4 =================
const recordBtn = document.getElementById('recordBtn');
let mediaRecorder, recordedChunks = [], isRecording = false, globalStream;
let recordingStartTime = 0;
let forceRenderInterval;

recordBtn.addEventListener('click', async () => {
    if (!isRecording) {
        try {
            const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            let videoStream;
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
            
            if(isMobile) {
                forceRenderInterval = setInterval(() => { canvas.renderAll(); }, 1000 / 30);
                videoStream = document.getElementById('whiteboard').captureStream(30);
            } else {
                videoStream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "browser", frameRate: 30 }, preferCurrentTab: true });
            }

            videoStream.getVideoTracks()[0].onended = () => {
                if (isRecording) {
                    mediaRecorder.stop();
                    globalStream.getTracks().forEach(t => t.stop());
                    isRecording = false;
                    recordBtn.innerHTML = '🔴 <span class="btn-text">تسجيل</span>';
                    if(forceRenderInterval) clearInterval(forceRenderInterval);
                }
            };

            globalStream = new MediaStream([...videoStream.getVideoTracks(), ...audioStream.getAudioTracks()]);
            
            let options = { mimeType: 'video/webm; codecs=vp9' };
            if (MediaRecorder.isTypeSupported('video/webm; codecs=vp9')) {
                options = { mimeType: 'video/webm; codecs=vp9', videoBitsPerSecond: 5000000 };
            } else {
                options = { mimeType: 'video/webm', videoBitsPerSecond: 5000000 };
            }

            mediaRecorder = new MediaRecorder(globalStream, options);
            
            mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) recordedChunks.push(e.data); };
            mediaRecorder.onstop = () => { 
                if(forceRenderInterval) clearInterval(forceRenderInterval);
                let duration = Date.now() - recordingStartTime;
                const blob = new Blob(recordedChunks, { type: 'video/webm' }); 
                
                ysFixWebmDuration(blob, duration, function(fixedBlob) {
                    const finalMp4Blob = new Blob([fixedBlob], { type: 'video/mp4' });
                    const a = document.createElement('a'); 
                    a.href = URL.createObjectURL(finalMp4Blob); 
                    a.download = 'شرح_السبورة.mp4'; 
                    a.click(); 
                    recordedChunks = [];
                });
            };
            
            recordingStartTime = Date.now();
            mediaRecorder.start(); 
            isRecording = true; 
            recordBtn.innerHTML = '⏹️'; 
        } catch(e) { alert("تم إلغاء التسجيل أو لم يتم إعطاء الصلاحيات."); }
    } else { mediaRecorder.stop(); globalStream.getTracks().forEach(t => t.stop()); isRecording = false; recordBtn.innerHTML = '🔴 <span class="btn-text">تسجيل</span>'; }
});

// ================= استيراد PDF والوسائط =================
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
let activePdfObject = null;

document.getElementById('pdfUpload').addEventListener('change', async function(e) {
    const file = e.target.files[0]; if(!file) return;
    document.getElementById('closeLeftBtn').click(); 

    const fileReader = new FileReader();
    fileReader.onload = async function() {
        const typedarray = new Uint8Array(this.result);
        try {
            const pdfDoc = await pdfjsLib.getDocument(typedarray).promise;
            const page = await pdfDoc.getPage(1);
            const viewport = page.getViewport({ scale: 2.0 });
            const renderCanvas = document.createElement('canvas');
            renderCanvas.width = viewport.width; renderCanvas.height = viewport.height;
            await page.render({ canvasContext: renderCanvas.getContext('2d'), viewport: viewport }).promise;
            
            fabric.Image.fromURL(renderCanvas.toDataURL(), function(fabricImg) {
                fabricImg.scaleToWidth(450); canvas.centerObject(fabricImg);
                fabricImg.pdfDoc = pdfDoc; fabricImg.pdfNumPages = pdfDoc.numPages; fabricImg.pdfCurrentPage = 1;
                
                activePdfObject = fabricImg; canvas.add(fabricImg);
                document.getElementById('pdfControls').classList.remove('hidden');
                updatePdfControls(); setTool('select'); canvas.setActiveObject(fabricImg);
            });
        } catch(error) { alert("حدث خطأ أثناء تحميل الملف."); }
        e.target.value = '';
    };
    fileReader.readAsArrayBuffer(file);
});

async function renderPageInsideObject(fabricObj) {
    if(!fabricObj || !fabricObj.pdfDoc) return;
    const page = await fabricObj.pdfDoc.getPage(fabricObj.pdfCurrentPage);
    const viewport = page.getViewport({ scale: 2.0 }); 
    const renderCanvas = document.createElement('canvas');
    renderCanvas.width = viewport.width; renderCanvas.height = viewport.height;
    await page.render({ canvasContext: renderCanvas.getContext('2d'), viewport: viewport }).promise;
    fabricObj.setSrc(renderCanvas.toDataURL(), function() { canvas.requestRenderAll(); });
}

function updatePdfControls() { if(activePdfObject) document.getElementById('pdfPageIndicator').innerText = `${activePdfObject.pdfCurrentPage} / ${activePdfObject.pdfNumPages}`; }

document.getElementById('nextPdfBtn').addEventListener('click', () => { if(activePdfObject && activePdfObject.pdfCurrentPage < activePdfObject.pdfNumPages) { activePdfObject.pdfCurrentPage++; renderPageInsideObject(activePdfObject); updatePdfControls(); }});
document.getElementById('prevPdfBtn').addEventListener('click', () => { if(activePdfObject && activePdfObject.pdfCurrentPage > 1) { activePdfObject.pdfCurrentPage--; renderPageInsideObject(activePdfObject); updatePdfControls(); }});
document.getElementById('closePdfBtn').addEventListener('click', () => { if(activePdfObject) canvas.remove(activePdfObject); document.getElementById('pdfControls').classList.add('hidden'); activePdfObject = null; canvas.requestRenderAll(); saveHistory(); });

let ytCounter = 0;
document.getElementById('ytBtn').addEventListener('click', () => {
    let url = prompt("رابط يوتيوب:");
    if (url) {
        let videoId = url.split('v=')[1]?.split('&')[0] || url.split('youtu.be/')[1]?.split('?')[0];
        if (videoId) {
            ytCounter++; let div = document.createElement('div'); div.id = 'yt-window-' + ytCounter;
            div.style.cssText = 'position:absolute; left:25%; top:25%; width:300px; height:200px; background:#fff; box-shadow:0 8px 24px rgba(0,0,0,0.3); z-index:1000; border-radius:10px; padding:35px 5px 5px 5px; resize:both; overflow:hidden; min-width:200px; min-height:150px;';
            let header = document.createElement('div'); header.innerHTML = '🎥 حركني من هنا'; header.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:35px; background:#f0f2f5; cursor:grab; padding:8px; font-weight:bold; font-size:11px;';
            let closeBtn = document.createElement('button'); closeBtn.innerText = '✖'; closeBtn.style.cssText = 'position:absolute; left:10px; top:5px; background:#e74c3c; color:#fff; border:none; border-radius:5px; padding:3px 8px; cursor:pointer;'; closeBtn.onclick = () => div.remove();
            let iframe = document.createElement('iframe'); iframe.src = `https://www.youtube.com/embed/${videoId}`; iframe.style.cssText = 'width:100%; height:100%; border:none;';
            header.appendChild(closeBtn); div.appendChild(header); document.getElementById('canvasWrapper').appendChild(div);
            let isDraggingVideo = false, startX, startY, initX, initY;
            header.onmousedown = (e) => { isDraggingVideo = true; iframe.style.pointerEvents = 'none'; startX = e.clientX || e.touches[0].clientX; startY = e.clientY || e.touches[0].clientY; initX = div.offsetLeft; initY = div.offsetTop; };
            window.addEventListener('mousemove', (e) => { if(isDraggingVideo) { div.style.left = initX + ((e.clientX || e.touches[0].clientX) - startX) + 'px'; div.style.top = initY + ((e.clientY || e.touches[0].clientY) - startY) + 'px'; } });
            window.addEventListener('mouseup', () => { isDraggingVideo = false; iframe.style.pointerEvents = 'auto'; });
        }
    }
});

document.getElementById('quranBtn').addEventListener('click', async () => {
    let surah = prompt("رقم السورة:", "1"); let ayah = prompt("رقم الآية:", "1");
    if (surah && ayah) {
        let res = await fetch(`https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/quran-uthmani`); let json = await res.json();
        if (json.code === 200) { let text = new fabric.IText(`﴿ ${json.data.text} ﴾\n[سورة ${json.data.surah.name}]`, { left: 150, top: 150, fontFamily: 'Cairo', fill: '#196f3d', fontSize: 24, textAlign: 'center', direction: 'rtl', fontWeight: 'bold' }); canvas.add(text); setTool('select'); canvas.setActiveObject(text); }
    }
});

document.getElementById('imageUpload').addEventListener('change', (e) => { 
    const reader = new FileReader(); 
    reader.onload = function(f) { fabric.Image.fromURL(f.target.result, function(img) { img.scaleToWidth(200); canvas.centerObject(img); canvas.add(img); setTool('select'); canvas.setActiveObject(img); }); }; 
    reader.readAsDataURL(e.target.files[0]); e.target.value = '';
});

document.getElementById('clearBtn').addEventListener('click', () => { canvas.clear(); setGrid('plain'); saveHistory(); });

// ================= القوائم والشريط =================
const rPanel = document.getElementById('rightPanel'), lPanel = document.getElementById('leftPanel');
const opR = document.getElementById('openRightPanel'), opL = document.getElementById('openLeftPanel');
const topBar = document.getElementById('mainTopBar'), opTop = document.getElementById('openTopBar'), clTop = document.getElementById('closeTopBar');

clTop.addEventListener('click', () => { topBar.classList.add('hidden-top'); opTop.style.display='flex'; });
opTop.addEventListener('click', () => { topBar.classList.remove('hidden-top'); opTop.style.display='none'; });

document.getElementById('closeRightBtn').addEventListener('click', () => { rPanel.classList.add('hidden-right'); opR.style.display='flex'; }); 
opR.addEventListener('click', () => { rPanel.classList.remove('hidden-right'); opR.style.display='none'; });

document.getElementById('closeLeftBtn').addEventListener('click', () => { lPanel.classList.remove('show-mobile'); lPanel.classList.add('hidden-left'); opL.style.display='flex'; }); 
opL.addEventListener('click', () => { lPanel.classList.remove('hidden-left'); opL.style.display='none'; });

document.getElementById('mobileMenuBtn').addEventListener('click', () => { lPanel.classList.toggle('show-mobile'); });

function setGrid(type) {
    currentGridType = type;
    if(type === 'plain') { canvas.setBackgroundColor(solidBgColor, canvas.renderAll.bind(canvas)); return; }
    const gc = document.createElement('canvas'); gc.width = 40; gc.height = 40; const ctx = gc.getContext('2d'); ctx.strokeStyle = '#e0e0e0'; ctx.lineWidth = 1;
    if(type === 'lines') { ctx.beginPath(); ctx.moveTo(0, 39); ctx.lineTo(40, 39); ctx.stroke(); } else if(type === 'squares') { ctx.strokeRect(0, 0, 40, 40); }
    canvas.setBackgroundColor(new fabric.Pattern({ source: gc, repeat: 'repeat' }), canvas.renderAll.bind(canvas));
}
document.querySelectorAll('#boardColors .color-circle').forEach(btn => btn.addEventListener('click', (e) => { solidBgColor = e.target.getAttribute('data-bg'); canvas.backgroundColor = solidBgColor; canvas.requestRenderAll(); updateBrush(); }));
document.querySelectorAll('.grid-btn').forEach(btn => btn.addEventListener('click', (e) => { document.querySelectorAll('.grid-btn').forEach(b => b.classList.remove('active-grid')); btn.classList.add('active-grid'); setGrid(btn.getAttribute('data-grid')); }));

setTool('pen');