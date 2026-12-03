/* Frontier OS - shared data model and state.
 * Every design (Aurelia, Terra, Pulse, Egoist) boots the same core, so all four expose exactly the same controls. */
(function (F) {
  'use strict';

  F.util = {
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    clamp: function (v, a, b) { return Math.max(a, Math.min(b, v)); },
    pad: function (n) { return (n < 10 ? '0' : '') + n; },
    fmtTime: function (d) { return d.getHours() + ':' + F.util.pad(d.getMinutes()); },
    fmtDur: function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + F.util.pad(s % 60); },
    uid: function () { return Math.random().toString(36).slice(2, 9); },
    get: function (obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj); },
    set: function (obj, path, val) { var ks = path.split('.'), o = obj; for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = val; return val; },
    ago: function (d) { var s = (Date.now() - d) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + ' min' : s < 86400 ? Math.floor(s / 3600) + ' h' : Math.floor(s / 86400) + ' d'; }
  };

  F.data = {
    profiles: [
      { id: 'ava', name: 'Ava', initials: 'AV', hue: 28, role: 'Owner' },
      { id: 'liam', name: 'Liam', initials: 'LI', hue: 205, role: 'Family' },
      { id: 'guest', name: 'Guest', initials: 'GU', hue: 140, role: 'Guest' }
    ],
    paints: [
      { id: 'crimson', name: 'Crimson', hex: '#b3121d' }, { id: 'midnight', name: 'Midnight', hex: '#0e2a47' },
      { id: 'pearl', name: 'Pearl', hex: '#e9ebee' }, { id: 'obsidian', name: 'Obsidian', hex: '#15161a' },
      { id: 'forest', name: 'Forest', hex: '#24513a' }, { id: 'champagne', name: 'Champagne', hex: '#c9a227' },
      { id: 'plum', name: 'Plum', hex: '#5c1a6e' }, { id: 'ember', name: 'Ember', hex: '#d9531a' },
      { id: 'lagoon', name: 'Lagoon', hex: '#1b6f8a' }, { id: 'graphite', name: 'Graphite', hex: '#6c727c' }
    ],
    accents: [
      { id: 'gold', name: 'Gold', hex: '#e8b923' }, { id: 'signal', name: 'Signal', hex: '#ff6a1a' },
      { id: 'cyan', name: 'Cyan', hex: '#22d3ee' }, { id: 'lime', name: 'Lime', hex: '#a3e635' },
      { id: 'violet', name: 'Violet', hex: '#a78bfa' }, { id: 'rose', name: 'Rose', hex: '#fb7185' }
    ],
    calipers: [
      { id: 'blue', name: 'Blue', hex: '#1c4dff' }, { id: 'red', name: 'Red', hex: '#d81e1e' },
      { id: 'yellow', name: 'Yellow', hex: '#f2c200' }, { id: 'black', name: 'Black', hex: '#1a1b1f' },
      { id: 'silver', name: 'Silver', hex: '#b9bec6' }
    ],
    rims: [
      { id: 'alloy', name: 'Alloy', hex: '#c3c8d0' }, { id: 'dark', name: 'Dark', hex: '#2a2c31' },
      { id: 'bronze', name: 'Bronze', hex: '#9a6a3c' }, { id: 'white', name: 'White', hex: '#f1f3f5' }
    ],
    driveModes: [
      { id: 'comfort', name: 'Comfort', icon: 'fa-feather' }, { id: 'eco', name: 'Eco', icon: 'fa-leaf' },
      { id: 'sport', name: 'Sport', icon: 'fa-bolt' }, { id: 'terrain', name: 'Terrain', icon: 'fa-mountain-sun' }
    ],
    tracks: [
      { id: 't1', title: 'Aurora Line', artist: 'Nimbus', album: 'Long Way North', dur: 248, art: ['#7b5cff', '#22d3ee'] },
      { id: 't2', title: 'Midnight Circuit', artist: 'Kora', album: 'Afterglow', dur: 214, art: ['#ff7a59', '#ffd166'] },
      { id: 't3', title: 'Solar Drift', artist: 'Helio', album: 'Quiet Machine', dur: 301, art: ['#f6d365', '#fda085'] },
      { id: 't4', title: 'Glass Harbour', artist: 'Mira Sol', album: 'Tides', dur: 196, art: ['#43e97b', '#38f9d7'] },
      { id: 't5', title: 'Paper Planes (Live)', artist: 'The Northbound', album: 'Sessions', dur: 272, art: ['#4facfe', '#00f2fe'] }
    ],
    contacts: [
      { id: 'mia', name: 'Mia', initials: 'MI', hue: 322, status: 'Online' },
      { id: 'noah', name: 'Noah', initials: 'NO', hue: 202, status: 'Driving' },
      { id: 'design', name: 'Design Team', initials: 'DT', hue: 40, status: '4 members' },
      { id: 'care', name: 'Frontier Care', initials: 'FC', hue: 152, status: 'Official', official: true },
      { id: 'zoe', name: 'Zoe', initials: 'ZO', hue: 266, status: 'At the studio' },
      { id: 'dad', name: 'Dad', initials: 'DA', hue: 14, status: 'Last seen 1 h ago' }
    ],
    threads: {
      mia: [
        { from: 'them', text: 'Are we still on for the coast drive on Saturday?', t: '09:12' },
        { from: 'me', text: 'Yes! I will pick you up at eight.', t: '09:14' },
        { from: 'them', text: 'Perfect. Bring the good playlist.', t: '09:15', react: '♥' }
      ],
      noah: [
        { from: 'them', text: 'Charging at the mall, 20 minutes.', t: '08:40' },
        { from: 'me', text: 'Nice, grab a coffee for me?', t: '08:41' },
        { from: 'them', text: 'Already did. See you at the office.', t: '08:43' }
      ],
      design: [
        { from: 'them', text: 'Zoe: New cluster icons are in review.', t: 'Yesterday' },
        { from: 'them', text: 'Marcus: I left notes on the motion spec.', t: 'Yesterday' },
        { from: 'me', text: 'Looks great. Ship it.', t: 'Yesterday' }
      ],
      care: [
        { from: 'them', text: 'Your tyre pressure check is due. Front right reads 1.9 bar.', t: 'Mon' },
        { from: 'them', text: 'Software 2026.12.1 is ready to install when parked.', t: 'Mon' }
      ],
      zoe: [
        { from: 'them', text: 'Studio is open late if you want to see the model.', t: 'Sun' },
        { from: 'me', text: 'On my way.', t: 'Sun' }
      ],
      dad: [
        { from: 'them', text: 'Call me when you get a chance.', t: 'Sat' },
        { from: 'me', text: 'Will do. Love you.', t: 'Sat' }
      ]
    },
    replies: {
      mia: ['Sounds good to me.', 'Can’t wait!', 'I will be ready by the door.'],
      noah: ['On it.', 'See you soon.', 'Traffic is light right now.'],
      design: ['Thanks, noted.', 'I will review after lunch.', 'Looks good from my side.'],
      care: ['Thank you, we have scheduled the check.', 'Our team is here 24/7.'],
      zoe: ['Perfect, see you soon.', 'I will put the kettle on.'],
      dad: ['Love you too.', 'Drive safe.', 'Call me tomorrow.']
    },
    quickReplies: ['On my way', 'Sounds good', 'I am driving, text you later', 'Can you call me?', 'See you soon'],
    pois: [
      { id: 'home', name: 'Home', icon: 'fa-house', x: 2, y: 6, hue: 200 },
      { id: 'work', name: 'Work', icon: 'fa-briefcase', x: 9, y: 3, hue: 28 },
      { id: 'airport', name: 'Airport', icon: 'fa-plane-departure', x: 11, y: 7, hue: 265 },
      { id: 'charge', name: 'Supercharger', icon: 'fa-charging-station', x: 5, y: 5, hue: 150 },
      { id: 'mall', name: 'Mall', icon: 'fa-bag-shopping', x: 7, y: 7, hue: 330 },
      { id: 'garden', name: 'Botanical Garden', icon: 'fa-tree', x: 3, y: 2, hue: 110 },
      { id: 'stadium', name: 'Stadium', icon: 'fa-futbol', x: 8, y: 1, hue: 12 },
      { id: 'harbour', name: 'Harbour', icon: 'fa-anchor', x: 0, y: 8, hue: 190 }
    ],
    issues: [
      { id: 'i12', no: 12, title: 'The Quiet Machine', date: 'December 2026', cover: 'assets/feed/cover-quiet-machine.jpg', accent: '#e8b923' },
      { id: 'i11', no: 11, title: 'Far Horizons', date: 'November 2026', cover: 'assets/feed/coastal-road.jpg', accent: '#39d0ff' },
      { id: 'i10', no: 10, title: 'City of Light', date: 'October 2026', cover: 'assets/feed/city-light.jpg', accent: '#ff7a59' }
    ],
    articles: [
      {
        id: 'a1', issue: 'i12', cat: 'Wheels', title: 'The Quiet Machine',
        dek: 'Inside the studio where a new kind of electric grand tourer was drawn around silence.',
        img: 'assets/feed/cover-quiet-machine.jpg', author: 'Elena Rostova', read: '6 min', hue: 42,
        quote: 'We started with the sound of nothing, then built a car around it.',
        body: [
          'The first thing you notice in the studio is what you do not hear. No engines, no cooling fans, no clatter of tools. Just the soft tick of a stylus on glass and, somewhere behind a curtain, a kettle coming to the boil.',
          'For decades the sound of a car was its signature. Engineers tuned exhausts the way luthiers tune soundboards. An electric car has none of that, and the team decided early that silence was not a gap to be filled with fake noise, but the point of the whole exercise.',
          'So the work became subtractive. Door seals were re-drawn three times to remove a faint whistle at motorway speed. The glass was made thicker at the front and thinner at the rear, so the cabin sounds like a room rather than a tunnel. Even the indicator relay was moved so its click would be felt in the steering wheel rather than heard in the cabin.',
          'The result is a car that seems to slow time. At a hundred kilometres an hour the loudest thing inside is the conversation. It changes how you drive: you arrive less tired, and you notice more.',
          'There is a temptation to add. A synthetic hum here, a rising tone there. The studio resisted it. Their rule was simple: if a sound does not tell the driver something useful, it does not belong.'
        ]
      },
      {
        id: 'a2', issue: 'i12', cat: 'Design', title: 'Light as an Instrument',
        dek: 'How ambient lighting became the new interface.',
        img: 'assets/feed/interior-night.jpg', author: 'Marcus Vale', read: '4 min', hue: 28,
        quote: 'A line of light can say more than a screen full of icons.',
        body: [
          'Every new car has a screen. What is changing is everything around it. Thin lines of light now run along dashboards and doors, and they are no longer decoration: they are becoming the primary way a car talks to you.',
          'A soft pulse on the left edge means someone is in your blind spot. A warm sweep across the dash means the cabin is warming up. A single cool line that follows your finger is how you find the volume in the dark.',
          'Designers talk about light the way typographers talk about type. It has weight, rhythm and a voice. Too much and it becomes noise; too little and it is invisible. The best systems are quiet until they are needed.',
          'The hardest part is restraint. A light that is right for a night drive is wrong for a tunnel, and wrong again for a bright afternoon. So the system reads the sky, the road and the driver, and adjusts all three.'
        ]
      },
      {
        id: 'a3', issue: 'i11', cat: 'Travel', title: 'The Long Coast Road',
        dek: 'Three days, one charging map, and the best view in the country.',
        img: 'assets/feed/coastal-road.jpg', author: 'Tamsin Okafor', read: '7 min', hue: 196,
        quote: 'The road is not the obstacle between you and the view. It is the view.',
        body: [
          'The coast road runs for four hundred kilometres and almost never goes straight. It climbs over headlands, drops into coves, and follows the curve of the cliffs so faithfully that the map looks like a seismograph.',
          'We planned the trip around charging, not around distance. Three stops, each one a small town with a bakery or a fishing harbour within walking distance of the charger. The car would be ready in twenty-five minutes; the coffee took longer.',
          'On the second morning the fog came down and the road disappeared into it. The drive became a study in trust: the lane keeping, the gentle curve of the headlights, the quiet of the cabin.',
          'By the third day we had stopped taking photographs. The best moments were the ones that would not fit in a frame: a pod of dolphins off the left headland, the smell of pine after rain, the way the light turns silver at six in the evening.'
        ]
      },
      {
        id: 'a4', issue: 'i10', cat: 'Architecture', title: 'Glass and Blue Hour',
        dek: 'The pavilions that turn a commute into a gallery visit.',
        img: 'assets/feed/glass-architecture.jpg', author: 'Jonas Lindqvist', read: '5 min', hue: 188,
        quote: 'At blue hour every window is a painting and every street a gallery.',
        body: [
          'There is a twenty-minute window after sunset when the sky and the city are the same colour. Architects call it blue hour; photographers call it the best light of the day.',
          'A new generation of glass pavilions is built for exactly this moment. Their facades are curved so they catch the sky from every angle, and their interiors glow like lanterns as the street lights come on.',
          'What makes them interesting is not how they look from a drone, but how they feel at street level: you walk past and see yourself, the sky and the traffic in the same pane of glass, and for a second the city seems to be looking back.',
          'The best of them are public rooms rather than objects. You can sit, charge a phone, wait for a tram. Architecture that expects you to stay is the rarest kind.'
        ]
      },
      {
        id: 'a5', issue: 'i12', cat: 'Design', title: 'Objects That Age Well',
        dek: 'A ceramicist, a watchmaker and a leatherworker on patina.',
        img: 'assets/feed/design-still-life.jpg', author: 'Priya Raman', read: '5 min', hue: 30,
        quote: 'A good material does not wear out. It wears in.',
        body: [
          'Ask a ceramicist what she loves about a bowl and she will point to the glaze where the spoon has left a faint mark. The mark is not damage. It is evidence that the bowl has been used, and used well.',
          'The watchmaker says the same about brass. A case that has never been polished develops a warm tone that no factory finish can imitate. The leatherworker shows a strap that has taken the shape of its owner’s wrist.',
          'Design for cars is beginning to learn this lesson. Instead of surfaces that look best on delivery day, there is a new interest in materials that improve: open-pore wood, untreated metal, wool that softens.',
          'It asks for a different kind of patience from everyone involved, and it changes what ownership means. You are not consuming an object; you are starting a relationship with one.'
        ]
      },
      {
        id: 'a6', issue: 'i10', cat: 'Culture', title: 'After the Last Train',
        dek: 'Night cities, photographed between midnight and dawn.',
        img: 'assets/feed/city-light.jpg', author: 'Ines Duarte', read: '4 min', hue: 215,
        quote: 'The city at night is the same city, with the volume turned down.',
        body: [
          'A photographer who works nights will tell you that the city changes character at about one in the morning. The traffic thins, the lights stay on, and the buildings stop performing.',
          'From a bridge, the light trails of the last cars write the city’s shape in the air. Red one way, white the other. It is the only time the road network becomes visible all at once.',
          'The pictures in this essay were made over three winters, between the last train and the first. They are not about loneliness. They are about the quiet industry of a place that never entirely sleeps.'
        ]
      }
    ],
    refs: [
      ['4fc8314521b346cbbc69f2edc6349d61.jpg', 'Home screen studies', 'Clock, weather and an icon grid on a dark canvas.'],
      ['d110b0fed411e8347d8273e4f33e6d20.jpg', 'Tablet dashboard', 'Calendar, storage and screen-time widgets side by side.'],
      ['1487924d3038752ce1de3f692e0e7f02.jpg', 'Modular widgets', 'Stacked cards and generous spacing on a phone mock-up.'],
      ['7beb2bfb6539eddd46c64e69b5987198.jpg', 'Stance', 'A car on a platform with pitch -8° and roll -6° read-outs.'],
      ['1464f9fd32e6151fd5703eaf0a3ea555.jpg', 'Tyre pressure', '2.5 bar on three wheels and a 1.9 bar warning on the fourth.'],
      ['ea7d9a5c43cfbe24f820e8da06c7a6f8.jpg', 'Off-road info', 'Drivetrain, altitude 35 m, bearing N52°E and wade sensing.'],
      ['0f40180f72c03796243764ccdfda5068.jpg', 'Transparent body', 'Per-wheel pressure labels over a see-through car, climate bar below.'],
      ['3c28ff116371c3dbf23c3a5b8db40f87.jpg', 'At a glance', 'Charge 75/100, 432 mi of range, climate and swipe to unlock.'],
      ['f4a32b900ae37bf958c8ead5d6462ff8.jpg', 'Instrument cluster', 'Map, steering angle, speed limit 40, 027 km/h and 2478 rpm.'],
      ['3e299e0afa496527e7f2527cd1cb8dd0.jpg', 'Car theme icons', 'Radio, media, theme, market and game centre in one grid.'],
      ['aa1e5bfd7ebb8837288c344e1d841184.jpg', 'Light theme icons', 'A sixteen-icon grid for a brighter interface.'],
      ['1a277bc01141aefc6886022c4fc79849.jpg', 'X-ray view', 'Wireframe body, top views and the drivetrain in cyan and orange.'],
      ['e278d4e008d9e30dc86a95c4326206f1.jpg', 'Minimal screens', 'A lock screen and a widget home, stripped to essentials.']
    ],
    apps: [
      { id: 'vehicle', name: 'Vehicle', cat: 'Mobility', icon: 'fa-car-side', grad: ['#f59e0b', '#ef4444'], rating: 4.9, size: 'Built in', core: 'vehicle', desc: 'Configure, monitor and update your vehicle.' },
      { id: 'nav', name: 'Navigation', cat: 'Mobility', icon: 'fa-location-arrow', grad: ['#22d3ee', '#3b82f6'], rating: 4.9, size: 'Built in', core: 'nav', desc: 'Routing, traffic, charging and turn-by-turn guidance.' },
      { id: 'messages', name: 'Messages', cat: 'Social', icon: 'fa-comment-dots', grad: ['#34d399', '#10b981'], rating: 4.8, size: 'Built in', core: 'messages', desc: 'Conversations, voice notes and quick replies.' },
      { id: 'feed', name: 'Feed', cat: 'Reading', icon: 'fa-newspaper', grad: ['#f472b6', '#c084fc'], rating: 4.7, size: 'Built in', core: 'feed', desc: 'A monthly digital magazine for the road.' },
      { id: 'games', name: 'Game Centre', cat: 'Games', icon: 'fa-gamepad', grad: ['#a78bfa', '#6366f1'], rating: 4.8, size: 'Built in', core: 'games', desc: 'Games, leaderboards and achievements.' },
      { id: 'weather', name: 'Weather+', cat: 'Weather', icon: 'fa-cloud-sun', grad: ['#38bdf8', '#818cf8'], rating: 4.6, size: '18 MB', desc: 'Hyperlocal forecasts, radar and road weather.' },
      { id: 'notes', name: 'Notes', cat: 'Productivity', icon: 'fa-note-sticky', grad: ['#fbbf24', '#f97316'], rating: 4.7, size: '12 MB', desc: 'Quick notes that sync with your phone.' },
      { id: 'calendar', name: 'Calendar', cat: 'Productivity', icon: 'fa-calendar-days', grad: ['#fb7185', '#f43f5e'], rating: 4.5, size: '22 MB', desc: 'Your day, with travel time built in.' },
      { id: 'radio', name: 'Radio', cat: 'Media', icon: 'fa-tower-broadcast', grad: ['#fda4af', '#e11d48'], rating: 4.4, size: '30 MB', desc: 'Local and global stations, crystal clear.' },
      { id: 'podcasts', name: 'Podcasts', cat: 'Media', icon: 'fa-podcast', grad: ['#c084fc', '#7c3aed'], rating: 4.8, size: '41 MB', desc: 'Shows queued up for the drive home.' },
      { id: 'dashcam', name: 'Dashcam', cat: 'Mobility', icon: 'fa-video', grad: ['#94a3b8', '#475569'], rating: 4.2, size: '64 MB', desc: 'Continuous recording with incident clips.' },
      { id: 'parking', name: 'Parking Finder', cat: 'Mobility', icon: 'fa-square-parking', grad: ['#60a5fa', '#2563eb'], rating: 4.3, size: '27 MB', desc: 'Live availability and automatic payment.' },
      { id: 'toll', name: 'Toll Pay', cat: 'Mobility', icon: 'fa-road', grad: ['#4ade80', '#16a34a'], rating: 4.1, size: '9 MB', desc: 'Gantries, bridges and tunnels on one account.' },
      { id: 'fitness', name: 'Fitness', cat: 'Health', icon: 'fa-heart-pulse', grad: ['#f87171', '#dc2626'], rating: 4.6, size: '35 MB', desc: 'Steps, stretches and posture on long drives.' },
      { id: 'audiobooks', name: 'Audiobooks', cat: 'Media', icon: 'fa-headphones', grad: ['#fdba74', '#ea580c'], rating: 4.7, size: '52 MB', desc: 'Stories that pick up where you left off.' },
      { id: 'kids', name: 'Kids Mode', cat: 'Family', icon: 'fa-child-reaching', grad: ['#fde047', '#f59e0b'], rating: 4.5, size: '48 MB', desc: 'A safe, quiet back seat.' },
      { id: 'themes', name: 'Theme Studio', cat: 'Personalise', icon: 'fa-palette', grad: ['#f0abfc', '#d946ef'], rating: 4.8, size: '26 MB', desc: 'Wallpapers, accents and icon packs.' },
      { id: 'markets', name: 'Markets', cat: 'Finance', icon: 'fa-chart-line', grad: ['#2dd4bf', '#0d9488'], rating: 4.3, size: '15 MB', desc: 'Indices, watchlists and alerts.' }
    ],
    games: [
      { id: 'apex', name: 'Apex Drift', genre: 'Racing', icon: 'fa-flag-checkered', grad: ['#ff7a59', '#ff2e63'], players: '128k', rating: 4.9, desc: 'Thread the traffic at 300 km/h. Near misses score.' },
      { id: 'gridlock', name: 'Gridlock', genre: 'Puzzle', icon: 'fa-table-cells-large', grad: ['#22d3ee', '#3b82f6'], players: '96k', rating: 4.7, desc: 'Slide and merge until the grid gives way.' },
      { id: 'orbit', name: 'Orbit Dash', genre: 'Arcade', icon: 'fa-circle-dot', grad: ['#a78bfa', '#6366f1'], players: '54k', rating: 4.6, desc: 'One button. Two orbits. Do not blink.' }
    ],
    leaders: {
      apex: [['Kaito', 4820], ['Mirela', 4410], ['Dev', 3980], ['Sol', 3550], ['Ava', 3120]],
      gridlock: [['Ines', 18400], ['Tobi', 15900], ['Priya', 12300], ['Mia', 9800], ['Ava', 7600]],
      orbit: [['Zed', 2200], ['Noor', 1980], ['Luca', 1710], ['Ava', 1490], ['Rin', 1200]]
    },
    achievements: [
      { id: 'first', game: 'apex', name: 'First Run', desc: 'Finish a race in Apex Drift.', icon: 'fa-flag', done: true },
      { id: 'near', game: 'apex', name: 'Close Shave', desc: 'Five near misses in one run.', icon: 'fa-bolt', done: false },
      { id: 'speed', game: 'apex', name: '300 Club', desc: 'Reach 300 km/h.', icon: 'fa-gauge-high', done: false },
      { id: 'merge', game: 'gridlock', name: 'Half Way', desc: 'Reach the 128 tile.', icon: 'fa-cubes', done: true },
      { id: 'win', game: 'gridlock', name: 'Gridlock Cleared', desc: 'Reach the 2048 tile.', icon: 'fa-trophy', done: false },
      { id: 'orb', game: 'orbit', name: 'Steady Orbit', desc: 'Score 50 in Orbit Dash.', icon: 'fa-circle-notch', done: false }
    ],
    releaseNotes: [
      ['2026.12.1', 'Charging', 'Pre-conditioning now starts automatically when a Supercharger is selected in Navigation.'],
      ['2026.12.1', 'Driver assist', 'Smoother lane keeping in heavy rain and better hands-on detection.'],
      ['2026.12.1', 'Cabin', 'New ambient light scenes and a quieter night mode for the display.'],
      ['2026.12.1', 'Security', 'Improved phone-key hand-off and faster lock on walk-away.']
    ]
  };

  F.state = {
    ui: { app: 'home', sub: null, id: null, cc: false, notif: false, voice: false, profile: false, sheet: null, booting: true },
    system: { profile: 'ava', wifi: true, bt: true, cell: true, gps: true, volume: 42, brightness: 80, valet: false, sentry: true, night: false, temp: 24, weather: 'Clear' },
    climate: { temp: 21.5, fan: 2, mode: 'auto', seat: 0, defrost: false, sync: true },
    media: { track: 0, playing: true, pos: 74, shuffle: false, repeat: false },
    vehicle: {
      name: 'Frontier Saloon', paint: '#b3121d', accent: '#e8b923', caliper: '#1c4dff', rim: '#c3c8d0',
      driveMode: 'comfort', ride: 0, steer: 0, lights: 1, hazard: false, locked: true, charge: 76, range: 432, speed: 0,
      tyres: [2.5, 2.5, 1.9, 2.5], pitch: -8, roll: -6, altitude: 35, bearing: 52, twin: 'studio', view: 'hero', autoRotate: false,
      chargeLimit: 80, regen: 'auto', ota: { state: 'idle', progress: 0, version: '2026.11.4', next: '2026.12.1', lastCheck: 'Today, 08:02' }
    },
    nav: { dest: 'work', route: null, option: 'fast', guiding: false, progress: 0, speed: 0, zoom: 1, headingUp: true, query: '', recent: ['work', 'home', 'charge'] },
    messages: { unread: { mia: 1, care: 2 }, typing: null, query: '', draft: {} },
    feed: { issue: 'i12', cat: 'All', bookmarks: ['a2'], fontSize: 1 },
    store: { cat: 'All', query: '', installed: { vehicle: true, nav: true, messages: true, feed: true, games: true, weather: true, radio: true }, installing: {}, updates: { weather: '2026.12.0' } },
    games: { best: { apex: 3120, gridlock: 7600, orbit: 1490 }, xp: 1840, level: 7, active: null, scores: {} },
    notifications: [
      { id: 'n1', icon: 'fa-triangle-exclamation', title: 'Tyre pressure', text: 'Front right is at 1.9 bar. Recommended 2.5 bar.', t: '12 min ago', app: 'vehicle' },
      { id: 'n2', icon: 'fa-download', title: 'Software update', text: 'Version 2026.12.1 is ready to install.', t: '1 h ago', app: 'vehicle' },
      { id: 'n3', icon: 'fa-comment-dots', title: 'Mia', text: 'Perfect. Bring the good playlist.', t: '2 h ago', app: 'messages' }
    ]
  };

  F.threads = JSON.parse(JSON.stringify(F.data.threads));
})(window.FOS = window.FOS || {});
