// create a clickable grid
let grid = [];
let LENGTH = 16
// color setup
let BG = '#0d120e', OFF = '#1c241d', HEAD = '#f0e6c8';
let ROW_COLORS = ['#c9d99a', '#8fae6b', '#5d8a54', '#3a5e3f'];
// drum machine playhead
let BPM = 100;
let step = 0;
let lastStepTime = 0;
// load the sound
let sounds = [];
let INSTRUMENTS = ['cymbal', 'hat', 'snare', 'kick'];
// set up spectrogram
let fft;
let spec;
// spectrogram tuning
let floorDb = -90;   // quietest level that shows color (lower = more sensitive)
let ceilDb = -13;    // level that exhibits full color
let tilt = 4;        // dB per octave boost for higher frequencies to balance visual image
// ml5 control
let video;
let handPose;
let hands = [];
let pinching = { Left: false, Right: false };
// UI
let bpmSlider, clearButton;
let audioStarted = false;

async function setup() {
    createCanvas(windowWidth, windowHeight);
    noStroke();
    for (let i = 0; i < LENGTH * 4; i++) {
        grid[i] = 0;
    }
    // set up fft bins
    fft = new p5.FFT(1024);
    // load sound
    for (let i = 0; i < INSTRUMENTS.length; i++) {
        sounds[i] = await loadSound(INSTRUMENTS[i] + '.wav');
        sounds[i].connect(fft);
    }

    // create spectrogram on top half of the screen
    spec = createGraphics(width, height/2);
    spec.pixelDensity(1);
    spec.background(0);
    spec.noStroke();
    spec.colorMode(HSB, 360, 100, 100);

    video = createCapture(VIDEO, {flipped: true});
    video.size(width, height);
    video.hide(); // dont need to see the video
    handPose = await ml5.handPose({flipped: true, maxHands: 2});
    handPose.detectStart(video, handsDetected);

    // BPM slider (min, max, start value, step)
    bpmSlider = createSlider(60, 180, BPM, 1);
    bpmSlider.position(20, 20);
    bpmSlider.style('width', '160px');
    bpmSlider.style('accent-color', ROW_COLORS[0]);

    // clear button
    clearButton = createButton('clear');
    clearButton.position(200, 16);
    clearButton.mousePressed(clearGrid);
    clearButton.style('background', OFF);
    clearButton.style('color', HEAD);
    clearButton.style('border', '1px solid ' + ROW_COLORS[2]);
    clearButton.style('border-radius', '6px');
    clearButton.style('padding', '4px 12px');
    clearButton.style('font-family', 'monospace');
}

function draw() {
    BPM = bpmSlider.value();
    let stepLength = 15000/BPM;
    // forward a step
    if (millis() - lastStepTime >= stepLength) {
        step = (step + 1) % LENGTH;
        lastStepTime = millis();

        for (let i = 0; i < 4; i ++) {
            // check the playhead and play the sound
            let index = i * LENGTH + step;
            if (grid[index] == 1) {
            sounds[i].play();
            }
        }

    }
    background(BG);
    // draw the pads
    let cellWidth = width/LENGTH;
    let cellHeight = height/8;
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < LENGTH; j++) {
            let currentCell = i * LENGTH + j;
            
            // workout which index of the grid array the active cell corresponds to
            if (grid[currentCell] == 1) {
    
                fill(ROW_COLORS[i]);
            }
            else {
                fill(OFF);
            }

            // check if pad playhead is in current column, if so outline the current column
            if (j == step) {
                stroke(HEAD);
                strokeWeight(3);
            }
            else {
                noStroke();
            }
            // paint the pad
            rect(cellWidth * j + 20, cellHeight * (i+4), cellWidth - 20, cellHeight - 20, 10);

        }
    }

    // draw spectrogram
    drawSpectrogram();
    image(spec, 0, 0);

    // draw
    drawUI();

    // get hands index fingertip if detected
    for (let h of hands) {
        let tip = h.index_finger_tip;
        let thumb = h.thumb_tip;
        // get relative value of a pinch to the size of hand
        let pinchDist = dist(tip.x, tip.y, thumb.x, thumb.y);
        let palm = dist(h.wrist.x, h.wrist.y, h.middle_finger_mcp.x, h.middle_finger_mcp.y);
        let pinch = pinchDist/palm;
        let wasPinching = pinching[h.handedness];
        let isPinching = wasPinching;
        if (pinch < 0.25) {
            isPinching = true;
        }
        if (pinch > 0.4) {
            isPinching = false;
        }

        // link pinch to toggle the button
        if (isPinching == true && wasPinching == false) {
            toggleAt(tip.x, tip.y);
        }

        pinching[h.handedness] = isPinching; // remember the bool for next frame

        fill(255);
        noStroke();
        circle(tip.x, tip.y, 10);
    }

   
}

function mousePressed() {
    userStartAudio();
    audioStarted = true;
    toggleAt(mouseX, mouseY);
    
}
function toggleAt(x, y) {
    // flip the cell color when triggered
    let cellWidth = width/LENGTH;
    let cellHeight = height/8;
    let currentCol = floor(x/cellWidth);
    let currentRow = floor(y/cellHeight - 4);

    // flip the color according to rows
    if (currentCol >= 0 && currentCol < LENGTH && currentRow >= 0 && currentRow < 4) {
        let index = currentRow * LENGTH + currentCol;
        grid[index] = 1 - grid[index];
    }
    else return;

}

function drawSpectrogram() {
    // get spectrum from fft
    let spectrum = fft.analyze();
    // roll the spectrogram to the left
    // take the whole picture minus its leftmost column, and paste it 1 pixel to the left.
    // because the spectrogram generates from the right side.
    spec.copy(spec, 1, 0, spec.width - 1, spec.height, 0, 0, spec.width - 1, spec.height);

    for (let i = 0; i < spectrum.length; i++) {
        // log frequency axis, low at the bottom
        let y1 = map(log(i + 1), 0, log(spectrum.length), spec.height, 0);
        let y2 = map(log(i + 2), 0, log(spectrum.length), spec.height, 0);

        // convert bin's value to decibels
        // tilt correction
        let db = 20 * Math.log10(spectrum[i] + 1e-9);
        db += tilt * Math.log2(i + 1);
        // loudness sets color
        let a = constrain(map(db, floorDb, ceilDb, 0, 1), 0, 1);
        // purple → blue → green → yellow → red, loudest peaks stay deep saturated red
        let hue = map(a, 0, 1, 280, 0);
        let sat = 100;
        let bri = a * 100;

        spec.fill(hue, sat, bri);
        spec.rect(spec.width - 1, // the right most column
            y2, // top of frequency bin's band
            1, // one pixel wide
            y1 - y2 + 1 // bottom of bin's band
        );

    }

}

function handsDetected(result) {
    hands = result;
}

function drawUI() {
    noStroke();
    textFont('monospace');

    // BPM bar
    fill(HEAD);
    textSize(14);
    textAlign(LEFT, CENTER);
    text(BPM + ' BPM', 280, 28);

    if (!audioStarted) {
        textAlign(LEFT, CENTER);
        text('click to start sound', 20, 70);
    }

    // instrument labels
    let cellHeight = height / 8;
    textSize(11);
    textAlign(LEFT, TOP);
    for (let i = 0; i < INSTRUMENTS.length; i++) {
        if (grid[i * LENGTH] == 1) {
            fill(BG);
        }   // darker text if the first pad is lit
        else {
            fill(HEAD); 
        }            
        text(INSTRUMENTS[i], 28, cellHeight * (i + 4) + 8);
    }

}

function clearGrid() {
    for (let i = 0; i < grid.length; i++) {
        grid[i] = 0;
    }
}