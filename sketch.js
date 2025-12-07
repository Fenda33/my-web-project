let handpose;
let video;
let hands = [];
let img;
let currentMode = 'normal';

// Drawing-related variables
let freehandPaths = [];
let currentPath = [];
let circles = [];

function preload() {
    try {
        img = loadImage('image.jpg');
        console.log('Image loaded successfully');
    } catch (error) {
        console.warn('Image not found, using placeholder');
        img = null;
    }
}

function setup() {
    let canvas = createCanvas(800, 400);
    canvas.parent('canvas-container');
    console.log('Canvas created, size:', width, 'x', height);
    console.log('ml5 version:', ml5.version);
    
    // Create video stream using p5.js - this should trigger camera permission
    console.log('Creating video capture - requesting camera permission...');
    video = createCapture(VIDEO);
    video.size(400, 400);
    // Don't hide - show it on the right side
    video.position(400, 0);
    
    console.log('Video capture created');
    
    // Load HandPose model after a delay to ensure video is ready
    setTimeout(loadHandPoseModel, 1000);
    
    frameRate(30);
}

function loadHandPoseModel() {
    try {
        console.log('Loading HandPose model...');
        
        if (!video || !video.elt) {
            console.error('Video not ready yet, retrying...');
            setTimeout(loadHandPoseModel, 500);
            return;
        }
        
        console.log('Video element ready, initializing handpose...');
        handpose = ml5.handpose(video.elt, modelLoaded);
    } catch (error) {
        console.error('Error loading model:', error);
        document.getElementById('hand-status').textContent = 'Model loading failed';
    }
}

function modelLoaded() {
    console.log('HandPose model loaded successfully!');
    document.getElementById('hand-status').textContent = 'Model Ready - Detecting hands...';
    
    // Start continuous detection
    detectHands();
}

function detectHands() {
    if (handpose && video && video.elt && video.elt.readyState === video.elt.HAVE_ENOUGH_DATA) {
        handpose.predict(video.elt, (results) => {
            hands = results || [];
            if (hands.length > 0) {
                console.log('Hands detected:', hands.length);
            }
        });
    }
    requestAnimationFrame(detectHands);
}

async function draw() {
    background(45, 52, 54);
    updateStatusDisplay();
    
    // Display content based on current mode
    switch(currentMode) {
        case 'normal':
            drawNormalMode();
            break;
        case 'view':
            drawViewMode();
            break;
        case 'freehand':
            drawFreehandMode();
            break;
        case 'circle':
            drawCircleMode();
            break;
    }
    
    // Camera view is now handled by p5.js positioning
    // The video element is positioned at (400, 0)
    
    // Process hand detection results
    processHandDetection();
    
    // Draw divider line
    stroke(255, 100);
    strokeWeight(2);
    line(400, 0, 400, 400);
}

function processHandDetection() {
    if (hands && hands.length > 0) {
        let hand = hands[0];
        let indexTip = getIndexTip(hand);
        
        if (indexTip) {
            drawFingertipIndicator(indexTip);
            drawImageIndicator(indexTip);
            handleDrawing(indexTip, hand);
        }
        
        document.getElementById('hand-status').textContent = `${hands.length} hand(s) detected`;
    } else {
        document.getElementById('hand-status').textContent = 'No hand detected';
    }
}

function getIndexTip(hand) {
    if (!hand) return null;
    
    // Try keypoints first
    if (hand.keypoints && hand.keypoints.length > 0) {
        for (let i = 0; i < hand.keypoints.length; i++) {
            if (hand.keypoints[i].name && hand.keypoints[i].name.includes('index')) {
                return hand.keypoints[i];
            }
        }
    }
    
    // Try landmarks
    if (hand.landmarks && hand.landmarks.length > 8) {
        return {
            x: hand.landmarks[8][0],
            y: hand.landmarks[8][1]
        };
    }
    
    return null;
}

function getThumbTip(hand) {
    if (!hand) return null;
    
    // Try keypoints first
    if (hand.keypoints && hand.keypoints.length > 0) {
        for (let i = 0; i < hand.keypoints.length; i++) {
            if (hand.keypoints[i].name && hand.keypoints[i].name.includes('thumb')) {
                return hand.keypoints[i];
            }
        }
    }
    
    // Try landmarks
    if (hand.landmarks && hand.landmarks.length > 4) {
        return {
            x: hand.landmarks[4][0],
            y: hand.landmarks[4][1]
        };
    }
    
    return null;
}

function drawFingertipIndicator(tip) {
    if (!tip) return;
    push();
    fill(255, 0, 0, 200);
    noStroke();
    ellipse(tip.x, tip.y, 20, 20);
    pop();
}

function drawImageIndicator(tip) {
    if (!tip) return;
    let imgX = map(tip.x, 400, 800, 0, 400);
    push();
    if (currentMode === 'view') {
        fill(0, 255, 0, 200);
    } else {
        fill(255, 255, 0, 200);
    }
    noStroke();
    ellipse(imgX, tip.y, 15, 15);
    pop();
}

function handleDrawing(indexTip, hand) {
    if (!indexTip) return;
    let imgX = map(indexTip.x, 400, 800, 0, 400);
    let drawingPoint = { x: imgX, y: indexTip.y };
    
    if (currentMode === 'freehand') {
        currentPath.push(drawingPoint);
    }
}

function drawNormalMode() {
    if (img) {
        image(img, 0, 0, 400, 400);
    } else {
        fill(200);
        rect(0, 0, 400, 400);
        fill(0);
        textAlign(CENTER, CENTER);
        text('No image loaded', 200, 200);
    }
    drawModeTitle('Normal Mode', 'Display original image');
}

function drawViewMode() {
    if (!img) {
        fill(200);
        rect(0, 0, 400, 400);
        return;
    }
    
    // Create blurred image
    push();
    filter(BLUR, 4);
    image(img, 0, 0, 400, 400);
    pop();
    
    if (hands.length > 0) {
        let indexTip = getIndexTip(hands[0]);
        if (indexTip) {
            let imgX = map(indexTip.x, 400, 800, 0, 400);
            let regionSize = 100;
            let sx = constrain(imgX - regionSize/2, 0, 400 - regionSize);
            let sy = constrain(indexTip.y - regionSize/2, 0, 400 - regionSize);
            
            // Draw sharp region
            copy(img, sx, sy, regionSize, regionSize, sx, sy, regionSize, regionSize);
            
            // Draw border
            stroke(255, 255, 0);
            strokeWeight(3);
            noFill();
            rect(sx, sy, regionSize, regionSize);
        }
    }
    drawModeTitle('View Mode', 'Move finger to see clear area');
}

function drawFreehandMode() {
    if (img) {
        image(img, 0, 0, 400, 400);
    } else {
        fill(200);
        rect(0, 0, 400, 400);
    }
    
    // Draw path
    if (currentPath.length > 1) {
        push();
        stroke(0, 255, 0);
        strokeWeight(4);
        noFill();
        beginShape();
        for (let point of currentPath) {
            vertex(point.x, point.y);
        }
        endShape();
        pop();
    }
    
    drawModeTitle('Freehand Drawing Mode', 'Move finger to draw');
}

function drawCircleMode() {
    if (img) {
        image(img, 0, 0, 400, 400);
    } else {
        fill(200);
        rect(0, 0, 400, 400);
    }
    
    if (hands.length > 0) {
        let indexTip = getIndexTip(hands[0]);
        let thumbTip = getThumbTip(hands[0]);
        
        if (indexTip && thumbTip) {
            let imgX = map(indexTip.x, 400, 800, 0, 400);
            let distance = dist(indexTip.x, indexTip.y, thumbTip.x, thumbTip.y);
            let radius = constrain(distance * 0.3, 5, 80);
            
            push();
            fill(255, 0, 0, 100);
            noStroke();
            ellipse(imgX, indexTip.y, radius * 2, radius * 2);
            pop();
        }
    }
    
    drawModeTitle('Circle Mode', 'Use thumb and index finger to control circle size');
}

function drawModeTitle(title, description) {
    push();
    fill(255, 255, 255, 200);
    noStroke();
    rect(5, 35, 390, 50);
    fill(0);
    textAlign(LEFT);
    textSize(18);
    text(title, 15, 50);
    textSize(12);
    text(description, 15, 70);
    pop();
}

function updateStatusDisplay() {
    const modeNames = {
        'normal': 'Normal Mode',
        'view': 'View Mode',
        'freehand': 'Freehand Drawing',
        'circle': 'Circle Mode'
    };
    
    document.getElementById('current-mode').textContent = modeNames[currentMode] || currentMode;
    document.getElementById('fps').textContent = frameRate().toFixed(1);
    
    // Update button status
    ['normal', 'view', 'freehand', 'circle'].forEach(mode => {
        let btn = document.getElementById(`btn-${mode}`);
        if (btn) {
            if (mode === currentMode) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        }
    });
}

// Global functions
window.setMode = function(mode) {
    currentMode = mode;
    console.log('Switched to mode:', mode);
}

window.exitMode = function() {
    if (currentMode === 'freehand' && currentPath.length > 0) {
        freehandPaths.push([...currentPath]);
        currentPath = [];
    }
    currentMode = 'normal';
}

// Keyboard control
function keyPressed() {
    switch(key.toLowerCase()) {
        case 'v': window.setMode('view'); break;
        case 'f': 
            window.setMode('freehand');
            currentPath = [];
            break;
        case 'c': window.setMode('circle'); break;
        case 'e': window.exitMode(); break;
    }
    return false;
}
