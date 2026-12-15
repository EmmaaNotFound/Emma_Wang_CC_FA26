// importing photo
let photo;
// reading the photo
let avgBrightness;
let avgWarmth;
let mood;
// generate story
let story;
// allocate story on photo
let lines = [];
// photo fade
let fade = 0;
let fadedColor, fadedGrey;
// keyword detection setup
let keywordInput;
// speech read aloud
let voice;
let voicePaused = false;
// guessing elements int the photo
let classifier;
let modelLoaded = false;
// demo
let demoPhotos = ['demo/warm.jpg', 'demo/cozy.webp', 'demo/light.png', 'demo/eternal.JPG'];

function setup() {
    createCanvas(windowWidth, windowHeight);
    // user upload picture
    let input = createFileInput(gotFile);
    input.position(10, 10); // set position to top left corner

    textFont('Courier New');

    keywordInput = createInput(''); // create an empty text box
    keywordInput.position(10, 40); 
    keywordInput.attribute('placeholder', "what's in the photo? e.g. a slide, friends");
    keywordInput.changed(retell); // retells the story when presses Enter

    // set up voice
    voice = new p5.Speech();
    voice.interrupt = true; // when switch to new story, the speech will get cut off and restarted

    // image element guesser
    classifier = ml5.imageClassifier('MobileNet', modelReady);
    // a button to perform the guess
    let guessButton = createButton('make a guess');
    guessButton.position(220, 40);
    guessButton.mousePressed(makeGuess);
}

function draw() {
    background(0);
    // check if a photo gets uploaded, if so, create an image
    if(photo) {
        // scale image size to screen canvas size
        let widthScale, heightScale, w, h;
        widthScale = width/photo.width;
        heightScale = height/photo.height;
        w = photo.width * min(widthScale, heightScale);
        h = photo.height * min(widthScale, heightScale);

        let photoX = (width - w)/2; // photo's left edge
        let photoY = (height - h)/2;

        if (fadedColor) {

            image(fadedColor, photoX, photoY, w, h);
            tint(255, fade * 255);
            image(fadedGrey, photoX, photoY, w, h);
            noTint();
        }
        else {
            image(photo, photoX, photoY, w, h); // the most fresh memory, before pressing space to fade
        }
        // visual effect
        drawNoise(photoX, photoY, w, h);
        
        let drawColored = fadedColor ? fadedColor : photo; // if there's colored version, then draw colored version of glitched strips
        drawGlitch(drawColored, fadedGrey, photoX, photoY, w, h);
        drawFlicker(photoX, photoY, w, h);
        drawScanLines(photoX, photoY, w, h);

        // text style
        drawingContext.shadowColor = 'black';
        drawingContext.shadowBlur = 16; // soft dark glow behind the letters
        // draw text on the image
        for (let textbox of lines) {
            textSize((textbox.size * h));
            let boxW = textbox.w * w; // text box width
            let lineCount = ceil(textWidth(textbox.text) / boxW) + 1;   // how many lines the text wraps into, +1 is for slack
            let boxH = lineCount * textLeading(); // lines × line spacing -> box height

            // make sure the box fits inside its own band so it doesn't overlap the sentence below
            // ffirst, widening the box so the text wraps into fewer lines
            while (boxH > textbox.room * h && boxW < 0.6 * w) {
                boxW = boxW + 0.05 * w;
                lineCount = ceil(textWidth(textbox.text) / boxW) + 1; // re-measure with the new width
                boxH = lineCount * textLeading(); // recalculate box height every time
            }
            // if it's still too tall, then shrink the text, but set a limit so it stays readable
            let fitSize = textbox.size * h;
            while (boxH > textbox.room * h && fitSize > 10) {
                fitSize = fitSize - 1; // keep shrinking unil it fits
                textSize(fitSize);
                lineCount = ceil(textWidth(textbox.text) / boxW) + 1; // re-measure with the new size
                boxH = lineCount * textLeading();
            }

            let boxLeft = photoX + textbox.x * w; // left edge of box
            let boxTop = photoY + textbox.y * h; // top edge of box

            fill(255);

            // check if the text box spills over the edges
            if (boxLeft + boxW > photoX + w){
                boxLeft = photoX + w - (boxW + 10);
            }
            if (boxTop + boxH > photoY + h) {
                boxTop = photoY + h - (boxH + 10);
            }
            // draw text
            text(textbox.text, boxLeft, boxTop, boxW); // apply scaling factor of text
            text(textbox.text, boxLeft, boxTop, boxW); 
            
        }
        drawingContext.shadowBlur = 0; // turn off


    }   
}

function imageReady(img) { // calls when finished loading image
    photo = img;
    fade = 0;
    fadedColor = null; // reset fading when reuploading image
    keywordInput.value('');
    // shrink a copy of image to be used when measuring for efficiency
    // still draws the original resolution
    let imgCopy = img.get();
    imgCopy.resize(600, 0);

    // measure image
    let reading = measurePhoto(imgCopy);
    avgBrightness = reading.brightness;
    avgWarmth = reading.warmth;

    mood = chooseMood(avgBrightness, avgWarmth); // detect mood
    story = writeStory(mood, fade, getKeywords());

    // take focus off the uplaod button so space doesn't reopen it
    document.activeElement.blur();

    // putting sentence on the photo
    placeLines();
    speakStory();
}

function gotFile(file) { // called by the upload
    loadImage(file.data, imageReady)

}

function measurePhoto(img) {
    img.loadPixels();
    let briTotal = 0;
    let warmthTotal = 0;
    let numPixel = 0;
    
    for (let i = 0; i < img.pixels.length; i += 4) {
        let bri, warmth;
        let r, g, b;
        r = img.pixels[i];
        g = img.pixels[i + 1];
        b = img.pixels[i + 2];
        bri = 0.299*r + 0.587*g + 0.114*b; // calculate brightness with compensation on green.
        warmth = r - b;

        briTotal += bri;
        warmthTotal += warmth;
        numPixel++;   
    }

    return {brightness: briTotal / numPixel / 255, warmth: warmthTotal / numPixel / 255} // return scaled average brightness range from 0 - 1, warmth range from -1 to 1
}


// fade the memory through keyboard control
function keyPressed() {
    if (document.activeElement === keywordInput.elt) { // if typing in the keyword box, ignore keys so it doesn't fade thephoto
            return;
        }
    // load demo
    if (key >= '1' && key <= '4') {
        loadImage(demoPhotos[int(key) - 1], imageReady); 
    }
    if (key === ' ' && photo) {
        fade = min(1, fade + 0.15); // memory fade

        // copy photo to fade when keypressed
        fadedColor = photo.get();
        fadedColor.resize(1200, 0); // shrink the photo before applying filter to avoid freeze
        fadedColor.filter(BLUR, fade * 6); // set blur strength, the fade strength grows with more key presses
        
        fadedGrey= fadedColor.get(); // lay a grey semi transparent copy of photo on the colored original to make partially grey effect
        fadedGrey.filter(GRAY);
        
        story = writeStory(mood, fade, getKeywords());
        placeLines();
        speakStory();
    }
    if (key == 'p' && photo) {
        if(voicePaused) {
            voice.resume();
        }
        else {
            voice.pause();
        }
        voicePaused = !voicePaused;
    }
}

// function to place lines on canvas. needs to be called each time space is pressed
function placeLines() {
    lines = []; // clear lines array before filling
    // putting sentence on the photo
    // pick where each sentence goes and how big the sentence is
    // set up vertical bands so that each sentence gets own slice of image height so it doesn't overlap
    let numBands = story.length + 4;
    let band = 1 / numBands;
    // decide band order so it distributes randomly
    let bandOrder = [];

    for (let i = 0; i < (numBands - 1); i++) {
        bandOrder.push(i);
    } // fill in with numbers in order
    bandOrder = shuffle(bandOrder); // randomize order
    for (let i = 0; i < story.length; i++) {
        let sentence = story[i];
        let offset = random(0, 0.3 * band); // random placement inside the band
        lines.push({
            text: sentence,
            x: random(0.1, 0.9), // across the width of the photo, in scale
            y: bandOrder[i] * band + offset, //across the height of the photo
            room: band - offset, // how much height the box can use before it reaches the next band
            size: random(0.015, 0.025),
            w: random(0.2, 0.4) // width of text box in fraction of photos width
        })
    }
}

// visual effect functions
function drawNoise(photoX, photoY, w, h){
    // fill photo with tiny random dots
    // more dots as fade grow
    let dots = floor(fade*900);
    noStroke();
    for (let i = 0; i < dots; i ++) {
        fill(255, random(20, 70));
        let x = random(photoX, photoX + w);
        let y = random(photoY, photoY + h);
        rect(x, y, 2, 2);
    }
}

function drawGlitch(img, greyImg, photoX, photoY, w, h) { // glitch strip that jumps from time to time
    // randomize glitch rate according to fade
    if (random() > fade * 0.25) {
        return;
    }
    
    let tx, ty, tw, th; // which rectangle of the image to take
    let dx, dy, dw, dh; // where on the screen to draw the taken rectange of the image

    tx = 0;
    ty = random(0, img.height); // randomize strip y location
    tw = img.width;
    th = random(2, 14);

    // draw strip on screen
    // scaling
    let pxScale = h / img.height;
    dx = photoX + random(-30, 30)*fade;
    dy = photoY + ty * pxScale;
    dw = w;
    dh = th * pxScale;

    image(img, dx, dy, dw, dh, tx, ty, tw, th);

    // if img is turning grey, match the glitch by drawing a grey version on top
    if (greyImg) {
        tint(255, fade * 255);
        image(greyImg, dx, dy, dw, dh, tx, ty, tw, th); 
        noTint();
    }
}

function drawFlicker(photoX, photoY, w, h) {
    // photo dims or flash
    if(random() > 0.02 + fade * 0.06) { // flickers more as it fades
        return;
    }
    noStroke();
    if(random() < 0.5) {
        fill(color(255, 248, 210, 30));
    }
    else {
        fill(color(0, 60));
    }
    rect(photoX, photoY, w, h);
}

function drawScanLines(photoX, photoY, w, h) { // simulate TV effect
    stroke(0, 45);
    // horizontal
    for (let i = photoY; i < photoY + h; i+=3) {
        line(photoX, i, photoX + w, i);
    }
    noStroke();
}

// turn user input or auto detected keywords into separated string to fill the sentence with
// for exanple, turning "a slide, my friends" into "a slide", "my friends"
function getKeywords() {
    let pieces = keywordInput.value().split(',');
    let keywords = [];
    for (let piece of pieces) {
        piece = piece.trim();
        if (piece.length > 0) {
            keywords.push(piece);
        }
    }
    return keywords;
}
// retell story when called
function retell() {
    if (!photo) {
        return;
    }
    story = writeStory(mood, fade, getKeywords());
    placeLines();
    speakStory();
}

// speech read aloud
function speakStory() {
    // unpause voice if perviously paused
    if(voicePaused) {
        voice.resume();
        voicePaused = false;
    }
    // set rate and pitch so that it gets slower and lower when fade grows higher
    voice.setRate(1 - fade * 0.5);
    voice.setPitch(1 - fade * 0.5);
    // speak
    voice.speak(story.join(" "));
}


// element guesser ml5
function modelReady() {
    modelLoaded = true;
}

function makeGuess() {
    document.activeElement.blur(); // stop focusing the button once pressed
    if(!photo || modelLoaded == false) {
        return;
    }
    else {
        classifier.classify(photo.canvas, gotGuess);
    }

}

function gotGuess(results) {
    console.log(results);
    let names = [];
    for(let i = 0; i < 3; i ++) {
        if(results[i].confidence >= 0.2) {
            let element = results[i].label.split(',')[0].trim(); // take the msot confidence
            let article = "aeiou".includes(element[0]) ? "an" : "a"; 
            names.push(`${article} ${element}`);
        }
    }
    if (names.length > 0) {
        let guess = names.join(" or maybe ");
        keywordInput.value(guess);
    }

    retell();

}