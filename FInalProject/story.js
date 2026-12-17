// define the four moods
function chooseMood(brightness, warmth) {
    if(brightness >= 0.35 && warmth >= 0.1) { // bright and warm
        return "golden";
    }
    else if(brightness < 0.35 && warmth >= 0.1) { // dark and warm
        return "cozy";
    }
    else if(brightness >= 0.35 && warmth < 0.1) { // bright and cool
        return "light";
    }
    else { // dark and cool
        return "eternal";
    }
}

// vocabulary for each mood
let vocab = {
    golden: {
        // environment
        time: [
            "a long summer afternoon",
            "the hour after lunch when nothing happens",
            "back when things still happened as usual",
            "the last week of summer",
            "a day that passed in a blur",
            "a good afternoon that you couldn't quite hold on to"
        ],

        light: [
            "thick and golden",
            "bright and warm on everything it touched",
            "bright enough to make me squint",
            "spilling across the space",
            "a heavy glow",
            "buzzing softly"
        ],
        // sound: split by whether I was alone or with people
        sound: {
            alone: [
                "a fan turning somewhere",
                "the hum of the lights"
            ],
            together: [
                "people talking in the distance",
                "someone laughing in another room",
                "the chatter loud and clear",
                "the muffled murmur of voices that reminded me I wasn't alone"
            ]
        },
        // event: split the same way, so it matches the sound
        event: {
            alone: [
                "had the whole place to myself for a while",
                "was staring into the space, zoning out",
                "lost track of time doing absolutely nothing",
                "got lost in thought watching dust float in a beam of light"
            ],
            together: [
                "was waiting for someone to get me",
                "ran ahead and lost everyone else",
                "was staring into the space, zoning out",
                "was glad I had company",
                "lost track of time doing absolutely nothing"
            ]
        },
        // emotion
        feeling: [
            "completely safe",
            "lazy and happy",
            "like the day would never end",
            "like life was worth living again",
            "like something was about to change",
            "like I could finally have what I wanted",
            "like this could last forever",
            "like I belonged here",
            "loved"
        ],
        // reaction: split like sound and event (these four fit both)
        reaction: {
            alone: [
                "I stayed until someone called my name.",
                "I didn't want to go home.",
                "I tried to memorize everything.",
                "I closed my eyes, savoring this moment."
            ],
            together: [
                "I stayed until someone called my name.",
                "I didn't want to go home.",
                "I tried to memorize everything.",
                "I closed my eyes, savoring this moment."
            ]
        },
        // takeaway
        moral: [
            "I realized the best days were the ones where nothing happened.",
            "I didn't know I'd miss it so much while I was there.",
            "I didn't know I'd have to let go of a dream like this eventually.",
            "I thought I had all the time in the world to just stay right there.",
            "It took me years to realize that feeling safe and loved was the whole point of life.",
            "Some moments only make sense once they're already behind you.",
            "I wished I could have bottled up the warmth of that time.",
            "I didn't know what it meant to not be able to go back."
        ]
    },

    cozy: { // warm but dark mood
       time: [
            "late in the evening, when most people had gone home",
            "the last hour before closing",
            "after the day was already over",
            "an evening that got dark too early",
            "the time of the day when everything started to slow down"
       ],
       light: [
            "coming from somewhere I couldn't quite see",
            "like the color of an old lamp, almost running out",
            "warm, but not quite enough",
            "dim, like the place was already half asleep",
            "low enough to blend everything together",
            "low and amber"
       ],
       sound: {
            alone: [
                "my own footsteps",
                "music still playing to nobody",
                "the buzz of a light that's about to go out",
                "the gentle breeze coming from nowhere"
            ],
            together: [
                "faint chatter in the distance",
                "the last few voices saying goodbye",
                "someone calling a name down the hall"
            ]
       },
       event: {
            alone: [
                "stayed behind after everyone left",
                "was the last one still waiting",
                "lingered a little after the door was locked",
                "looked around at everything left out from earlier"
            ],
            together: [
                "watched the last few people gather their things to leave",
                "was waiting for someone to come get me",
                "followed the others out slowly",
                "was talking to someone quietly so we wouldn't break the stillness"
            ]
       },
       feeling: [
            "warm, but a little lonely",
            "like I wasn't supposed to be there",
            "quietly homesick",
            "like I'd already started missing this place",
            "held, even though no one was holding me",
            "like I wanted this moment to go on forever"
       ],
       reaction: {
            alone: [
                "I didn't tell anyone I'd stayed.",
                "I touched everything I could reach, like I was saying goodbye.",
                "I kept looking back at it."
            ],
            together: [
                "I walked slower than I needed to.",
                "I kept looking back at it."
            ]
       },
       moral: [
            "My existence felt more intense once everyone left.",
            "It was a strange comfort I felt when everything was quiet.",
            "The places that raised us didn't know we'd one day grow up.",
            "I didn't realize you don't get to know when a last time is happening.",
            "Nobody told me an ordinary goodbye could actually be the last one."
       ]
    },
    light: {
        time: [
            "early in the morning, before anyone else arrived",
            "a grey weekday afternoon",
            "the first day of something new",
            "a day that felt like it would never end",
            "when things were yet to begin",
            "one of those mornings that felt too quiet to be real",
            "a Tuesday that felt like a Sunday",
            "too early to be awake, let alone somewhere new"
       ],
       light: [
            "white and flat",
            "unusually pale, like it came through ice",
            "bright and cold",
            "so pale that nothing cast a shadow under it",
            "pale, like the sun hadn't warmed up yet",
            "sharp around the edges of everything"
       ],
       sound: {
            alone: [
                "almost nothing",
                "the buzz of fluorescent lights",
                "my own quiet breathing",
                "a door closing somewhere far away",
                "my own heartbeat"
            ],
            together: [
                "footsteps passing far away",
                "a bell ringing in another building",
                "the low murmur of a crowd I wasn't part of"
            ]
       },
       event: {
            alone: [
                "got there before anyone else",
                "stood there, not sure where to go",
                "sat somewhere I wasn't allowed and watched nothing happen",
                "traced the lines on the floor with my eyes"
            ],
            together: [
                "nodded at someone I recognized from afar",
                "was waiting for my name to be called",
                "sat next to someone I barely knew",
                "checked the time even though I wasn't in a rush"
            ]
       },
       feeling: [
            "calm, almost empty",
            "fully present, but almost invisible",
            "awake but a little lost",
            "like I was waiting for my real life to start",
            "like everything was still possible",
            "suspended between where I was and where I was going",
            "wide awake"
       ],
       reaction: {
            alone: [
                "I stood there longer than I needed to.",
                "I counted things over and over again.",
                "I tried to remember why I came.",
                "I took a deep breath just to hear it."
            ],
            together: [
                "I kept looking away, pretending I knew where I was going.",
                "I kept my headphones on with nothing playing.",
                "I stared at the back of someone's head.",
                "I didn't talk much."
            ],
       },
       moral: [
            "Maybe beginnings are quieter than I expected.",
            "I didn't know I was already living the part I'd miss.",
            "I spent so much time waiting to start that I probably missed the view.",
            "Waiting can be its own kind of place sometimes.",
            "I couldn't stop feeling smaller in this big empty world."

       ]
    },
    eternal: {
        time: [
            "late at night, long after I should have been home",
            "the minute right after the sun went down",
            "a night that could have been from any year",
            "so late that it didn't even feel like today anymore",
            "a night that felt suspended outside the rest of the week",
            "the kind of night that doesn't end",
            "the middle of the night"

       ],
       light: [
            "barely there, just enough to see the outline of things",
            "cold, but somehow gentle",
            "the color of the sky right before it all ended",
            "blue and thin",
            "coming from far away"

       ],
       sound: {
            alone: [
                "wind moving through bare branches",
                "nothing at all",
                "a car passing somewhere I couldn't see",
                "some being calling from another dimension"
            ],
            together: [
                "a dog barking in the distance",
                "my friend breathing next to me in the cold",
                "a siren soaring across the street"
            ]
       },
       event: {
            alone: [
                "couldn't sleep, so I went outside",
                "took the long way just to stay up a little longer",
                "was going to walk home alone",
                "stopped and looked up for a long time"
            ],
            together: [
                "was walking someone home, neither of us talking",
                "sat with a friend until we got cold",
                "stood, waiting for someone",
                "watched the lit windows go dark one by one"
            ]
       },
       feeling: [
            "like I could have been any age, in any year",
            "like time had stopped just for me",
            "like the past, present and future were happening all at once in front of me",
            "small, the way the universe makes you small",
            "alone, but not lonely"

       ],
       reaction: {
            alone: [
                "I held my breath so I wouldn't disturb anything.",
                "I closed my eyes and listened to the dark.",
                "I put my hands in my pockets and didn't move.",
                "I stood under the light until my shadow felt like company.",
                "I looked up until I forgot which way was down.",
                "I let myself believe someone, somewhere, was looking at the same sky.",
                "I tried to find the exact point where the night began."
            ],
            together: [
                "Neither of us said anything for a long time.",
                "I didn't want to be the first one to go inside.",
                "I hoped we could stay a little longer, in case something came through.",
                "I made a wish without knowing who it was for.",
                "I promised myself I'd remember this, and somehow I did."
            ]
       },
       moral: [
            "Some hopes and wishes don't belong to any specific year.",
            "This was the kind of time that brought up things the day forgets.",
            "I didn't know I'd still want a moment to last until it was gone.",
            "In a greater sense and dimension, some nights never really end.",
            "I think part of me is still standing there."
       ]
    },
}


// write story function that puts sentence pieces together
function writeStory(mood, fade, keywords) {
    let words = vocab[mood];
    let story = [];
    let memoryLevel; // memory fade level

    if (fade < 0.3) {
        memoryLevel = "clear";
    }
    else if (fade < 0.65) {
        memoryLevel = "hazy";
    }
    else {
        memoryLevel = "fragmented";
    }

    // pick once per story - was I alone or with people?
    // (so the sound and the event don't contradict each other)
    let company = random(["alone", "together"]);

    // tell story according to memory level
    if (memoryLevel == "clear") {
        story.push(`It was ${random(words.time)}.`);
        story.push(`The light was ${random(words.light)}.`);

        // two possible sentence starts, so not every line begins with "I"
        let sound = random(words.sound[company]);
        story.push(random([`I could hear ${sound}.`, `All I could hear was ${sound}.`]));

        story.push(`I ${random(words.event[company])}.`);

        // add in detected keyword
        if (keywords.length > 0) {
            let joinedKeywords = keywords.join(" and ");
            story.push(random([`I remember ${joinedKeywords} so clearly.`, `There was ${joinedKeywords}, right there.`]));
        }

        let feeling = random(words.feeling);
        story.push(random([`I felt ${feeling}.`, `It made me feel ${feeling}.`]));

        story.push(random(words.reaction[company]));
        story.push(random(words.moral));
    }
    else if (memoryLevel == "hazy") {
        story.push(random([`I think it was ${random(words.time)}.`, `It might have been ${random(words.time)}.`, `It must have been ${random(words.time)}.`, `It was ${random(words.time)}, more or less.`]));
        story.push(random([`Maybe the light was ${random(words.light)}.`, `The light was ${random(words.light)}, or at least that's how I picture it now.`, `I remember the light being ${random(words.light)}.`]));

        let sound = random(words.sound[company]);
        story.push(random([`I think I could hear ${sound}.`, `There might have been ${sound}.`, `I think there might have been ${sound}.`]));

        story.push(random([`Somehow, I ${random(words.event[company])}.`, `Maybe I ${random(words.event[company])}.`, `I ${random(words.event[company])}, if I remember it correctly.`, `Maybe I ${random(words.event[company])}, I'm not quite sure now.`]));

        // add in detected keyword
        if (keywords.length > 0) {
            let joinedKeywords = keywords.join(" and ");
            story.push(random([`I think there was ${joinedKeywords}.`, `There was ${joinedKeywords} somewhere, maybe.`, `There was ${joinedKeywords}. I'm not sure now.`]));
        }

        let feeling = random(words.feeling);
        story.push(random([`I must have felt ${feeling}.`, `I remember feeling ${feeling}.`]));

        let r = random(words.reaction[company]);
        // check special case when sentence starts with I/I'm, preventing them being turned into lower case
        if (r.startsWith("I ") || r.startsWith("I'")) {
            story.push("Maybe " + r);      
        } 
        else {
            story.push("Maybe " + r.charAt(0).toLowerCase() + r.slice(1)); 
        }

        story.push(random(words.moral));
    }
    else { // fragmented memorylevel result in some parts get forgotten, cut off, or skipped
        story.push(random([`It was ${random(words.time)}, maybe. I can't place it anymore.`, `I don't know when it was anymore.`, `Some time like ${random(words.time)}. Or later.`]));

        // only remember the light some of the time and may completely skip sound
        if (random() < 0.6) {
            story.push(random([`I don't remember what the light was like.`, `The light was... ${random(words.light)}? I'm not sure anymore.`, `Something about the light.`]));
        }

        if (random() < 0.5) {
            let sound = random(words.sound[company]);
            let soundCap = sound.charAt(0).toUpperCase() + sound.slice(1); // capitalize first letter since it starts a sentence 
            story.push(random([`I can't hear any of it anymore.`, `There was a sound. ${soundCap}, maybe.`]));
        }

        story.push(random([`Maybe I ${random(words.event[company])}. Or maybe that was someone else.`, `I don't remember what I was doing there.`, `I ${random(words.event[company])}, or I've made that part up.`]));

        if (keywords.length > 0) { // forgets one keyword, or forgets all
            let keyword = random(keywords);
            let keywordCap = keyword.charAt(0).toUpperCase() + keyword.slice(1);
            story.push(random([`${keywordCap}. That's all I can still see.`, `${keywordCap}... I keep coming back to that.`, `Was there ${keyword}? It feels like there was.`, `There was something else there. I can't see it anymore.`, `I know there was more in the picture.`, `Something was there that I can't remember anymore.`]));
        }

        let feeling = random(words.feeling);
        let feelingCap = feeling.charAt(0).toUpperCase() + feeling.slice(1);
        story.push(random([`I only remember that I felt ${feeling}.`, `What's left is a feeling, ${feeling}.`, `I can still feel it, though. ${feelingCap}.`]));

        // reaction gets cut off after its first four words
        let r = random(words.reaction[company]);
        let cutOff = r.split(" ").slice(0, 4).join(" ") + "...";
        story.push(random([cutOff, `I don't remember what I did after that.`]));

        // the moral stays clear and complete, it's like the one thing the memory still holds onto
        story.push(random(words.moral));
    }

    

    return story;

}