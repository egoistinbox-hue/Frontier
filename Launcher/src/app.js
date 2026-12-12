const STORAGE_KEY = 'frontier_launcher_state_v1';

const defaultState = {
  selectedGameId: 'autospace',
  workerUrl: '',
  installDir: 'C:\\FrontierGames',
  manifest: null,
  session: {
    signedIn: false,
    canonicalAccountId: '',
    displayName: 'Nomad',
    primaryProvider: '',
    googleLinked: false,
    epicLinked: false,
    xsollaUid: '',
    epicPuid: '',
    mockJwt: '',
    wallet: {
      credits: 12500,
      epiccoin: 40000,
      pigment: 1250,
      voltcoin: 28.4,
    },
    purchasedSkus: ['cluster_graphite'],
    profileRevision: 1,
  },
  logs: [
    '[launcher] Frontier Launcher initialized.',
    '[launcher] Single Sign-On cache ready — sign in once to share credentials across AutoSpace & future Battlezone.',
  ],
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      session: {
        ...structuredClone(defaultState.session),
        ...(parsed.session || {}),
        wallet: {
          ...structuredClone(defaultState.session.wallet),
          ...(parsed.session?.wallet || {}),
        },
      },
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function appendLog(line) {
  const stamp = new Date().toISOString().slice(11, 19);
  state.logs.push(`[${stamp}] ${line}`);
  if (state.logs.length > 40) state.logs.shift();
  saveState();
  renderConsole();
}

async function loadManifest() {
  const custom = state.workerUrl.trim().replace(/\/+$/, '');
  const targetUrl = custom ? `${custom}/manifest.json` : './manifest.sample.json';
  try {
    const resp = await fetch(targetUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    state.manifest = await resp.json();
    document.getElementById('cloudStatusText').textContent = custom
      ? `Cloudflare Manifest: v${state.manifest.latestVersion}`
      : `Manifest: Sample (v${state.manifest.latestVersion})`;
    appendLog(`Loaded manifest from ${targetUrl} (${state.manifest.games.length} titles).`);
    saveState();
    renderAll();
  } catch (err) {
    document.getElementById('cloudStatusText').textContent = 'Manifest Error (using sample)';
    appendLog(`Manifest fetch failed (${err.message}); falling back to local sample.`);
  }
}

function selectedGame() {
  const games = state.manifest?.games || [];
  return games.find((g) => g.id === state.selectedGameId) || games[0] || {
    id: 'autospace',
    title: 'AutoSpace',
    badge: 'FEATURED',
    tagline: 'Automotive Studio · Surfel GI & FrontierOS',
    version: '0.1.0-alpha',
    status: 'playable',
    executable: 'AutoSpaceLaunch',
    saveFile: 'AutoSpace.UserProfile',
    photonRegion: 'eu',
    r2Artifact: 'autospace/AutoSpace-latest.zip',
    patchNotes: [],
  };
}

function buildHandoffArgs(game) {
  const s = state.session;
  const handoffPath = `${state.installDir}\\Shared\\FrontierSession.handoff`;
  if (!s.signedIn) {
    return [
      `${game.executable}`,
      `-FRONTIER_GAME_ID=${game.id}`,
      `-FRONTIER_PROFILE_PATH=${state.installDir}\\Shared\\${game.saveFile}`,
      '# Sign in once in Launcher to inject -FRONTIER_CANONICAL_ACCOUNT & -FRONTIER_HANDOFF_FILE',
    ].join('\n');
  }
  const args = [
    `${game.executable}`,
    `-FRONTIER_GAME_ID=${game.id}`,
    `-FRONTIER_CANONICAL_ACCOUNT=${s.canonicalAccountId}`,
    `-FRONTIER_DISPLAY_NAME=${s.displayName}`,
    `-FRONTIER_PROFILE_PATH=${state.installDir}\\Shared\\${game.saveFile}`,
    `-FRONTIER_HANDOFF_FILE=${handoffPath}`,
  ];
  if (state.workerUrl.trim()) {
    args.push(`-FRONTIER_CLOUD_GATEWAY=${state.workerUrl.trim()}`);
  }
  if (s.epicLinked) {
    args.push('-AUTH_TYPE=exchangecode', `-AUTH_PASSWORD=<eos_exchange_code_for_${s.epicPuid}>`);
  }
  if (s.googleLinked) {
    args.push(`-FRONTIER_XSOLLA_UID=${s.xsollaUid}`, `-FRONTIER_XSOLLA_JWT=${s.mockJwt.slice(0, 32)}...`);
  }
  return args.join('\n');
}

function signInProvider(provider, linkOnly = false) {
  const s = state.session;
  if (linkOnly && !s.signedIn) {
    appendLog('Sign in with one provider first before linking a second identity.');
    return;
  }
  const hadGoogle = s.googleLinked;
  const hadEpic = s.epicLinked;
  s.signedIn = true;
  if (!s.canonicalAccountId) {
    s.canonicalAccountId = 'acct_frontier_91f0a2';
  }
  if (provider === 'google') {
    s.googleLinked = true;
    s.xsollaUid = s.xsollaUid || 'xsolla_google_8821';
    if (!s.primaryProvider) s.primaryProvider = 'xsolla_google';
    s.displayName = 'NomadGoogle';
  } else {
    s.epicLinked = true;
    s.epicPuid = s.epicPuid || 'puid_eos_4410';
    if (!s.primaryProvider) s.primaryProvider = 'epic_portal';
    if (!hadGoogle) s.displayName = 'NomadEpic';
  }
  s.mockJwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJhY2N0X2Zyb250aWVyIn0.launcher_sso_token';

  if (linkOnly) {
    appendLog(
      `Linked ${provider.toUpperCase()} -> canonical ${s.canonicalAccountId} (Google=${s.googleLinked}, Epic=${s.epicLinked}). Zero duplicate accounts created.`,
    );
  } else if ((hadGoogle && provider === 'epic') || (hadEpic && provider === 'google')) {
    appendLog(`Signed in via ${provider.toUpperCase()} — resolved to SAME canonical ${s.canonicalAccountId}.`);
  } else {
    appendLog(`Launcher SSO authenticated via ${provider.toUpperCase()} as ${s.canonicalAccountId}.`);
  }
  saveState();
  renderAll();
}

function signOutAll() {
  state.session = structuredClone(defaultState.session);
  appendLog('Signed out of Launcher SSO. Next game launch will prompt for login.');
  saveState();
  renderAll();
}

function simulateProgress(label, doneText) {
  const wrap = document.getElementById('patchProgressWrap');
  const lbl = document.getElementById('patchProgressLabel');
  const pct = document.getElementById('patchProgressPct');
  const fill = document.getElementById('patchProgressFill');
  wrap.classList.remove('hidden');
  let p = 0;
  lbl.textContent = label;
  const timer = setInterval(() => {
    p += 20;
    pct.textContent = `${p}%`;
    fill.style.width = `${p}%`;
    if (p >= 100) {
      clearInterval(timer);
      lbl.textContent = doneText;
      appendLog(doneText);
    }
  }, 140);
}

function switchView(viewId) {
  document.querySelectorAll('.nav-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.view === viewId);
  });
  document.querySelectorAll('.view').forEach((el) => {
    el.classList.toggle('active', el.id === `view-${viewId}`);
  });
}

function renderConsole() {
  document.getElementById('launchConsole').textContent = state.logs.join('\n');
}

function renderAll() {
  const s = state.session;
  const game = selectedGame();
  const games = state.manifest?.games || [game];

  // Header account chip
  document.getElementById('headerUserName').textContent = s.signedIn ? s.displayName : 'Sign In';
  const linkedList = [];
  if (s.googleLinked) linkedList.push('Google');
  if (s.epicLinked) linkedList.push('Epic');
  document.getElementById('headerProviders').textContent = s.signedIn
    ? `${linkedList.join(' + ')} · ${s.canonicalAccountId.slice(0, 14)}…`
    : 'Not authenticated';
  document.getElementById('headerAvatar').textContent = s.signedIn ? s.displayName[0].toUpperCase() : '?';

  // Sidebar games
  document.getElementById('gameCountBadge').textContent = String(games.length);
  const rail = document.getElementById('sidebarGameList');
  rail.innerHTML = '';
  for (const g of games) {
    const btn = document.createElement('button');
    btn.className = `game-rail-btn ${g.id === game.id ? 'active' : ''}`;
    btn.innerHTML = `
      <span class="game-rail-icon ${g.status === 'coming_soon' ? 'planned' : ''}">${g.title[0]}</span>
      <span class="game-rail-meta">
        <strong>${g.title}</strong>
        <small>${g.status === 'playable' ? 'Installed · Ready' : 'Planned · Shared SSO'}</small>
      </span>
    `;
    btn.onclick = () => {
      state.selectedGameId = g.id;
      saveState();
      renderAll();
      switchView('library');
    };
    rail.appendChild(btn);
  }

  // Hero card
  document.getElementById('heroBadge').textContent = game.badge || 'FRONTIER TITLE';
  document.getElementById('heroTitle').textContent = game.title;
  document.getElementById('heroTagline').textContent = game.tagline;
  document.getElementById('heroVersion').textContent = game.version;
  document.getElementById('heroSaveFile').textContent = game.saveFile;
  document.getElementById('heroAuthMode').textContent = s.signedIn
    ? `SSO Ready (${linkedList.join(' + ')})`
    : 'Offline / Sign in';
  document.getElementById('photonChip').textContent = `Photon: ${(game.photonRegion || 'eu').toUpperCase()}`;
  document.getElementById('previewTitleOverlay').textContent = game.title.toUpperCase();
  document.getElementById('previewSubOverlay').textContent = game.status === 'playable'
    ? 'FrontierOS Tablet HMI + EOS Lobbies'
    : 'Queued on Frontier Engine · Shared Account & Wallet';
  document.getElementById('previewAccountCode').textContent = s.signedIn ? s.canonicalAccountId : 'offline-guest';
  document.getElementById('previewCredits').textContent = `${s.wallet.credits.toLocaleString()} CR`;
  document.getElementById('r2ArtifactText').textContent = game.r2Artifact ? `R2: ${game.r2Artifact}` : 'R2: Planned build';

  const launchBtn = document.getElementById('launchBtn');
  launchBtn.textContent = game.status === 'playable' ? `▶ Play ${game.title}` : `◷ ${game.title} (Coming Soon)`;
  launchBtn.disabled = game.status !== 'playable';

  const patchUl = document.getElementById('patchNotesList');
  patchUl.innerHTML = '';
  for (const note of game.patchNotes || []) {
    const li = document.createElement('li');
    li.textContent = note;
    patchUl.appendChild(li);
  }

  // Account view
  document.getElementById('canonicalIdBadge').textContent = s.signedIn ? s.canonicalAccountId : 'Not signed in';
  document.getElementById('linkedSummaryBox').innerHTML = s.signedIn
    ? `<strong>Active Canonical Account:</strong> <code>${s.canonicalAccountId}</code> · <strong>Google (Xsolla):</strong> ${s.googleLinked ? 'Linked (' + s.xsollaUid + ')' : 'Not linked'} · <strong>Epic EOS:</strong> ${s.epicLinked ? 'Linked (' + s.epicPuid + ')' : 'Not linked'} · <strong>.UserProfile rev ${s.profileRevision}</strong>`
    : 'Not signed in yet. Sign in with Google (Xsolla) or Epic above — once authenticated, every game launched here reuses the same session.';

  // Wallet view
  document.getElementById('walletCredits').textContent = `${s.wallet.credits.toLocaleString()} CR`;
  document.getElementById('walletEpiccoin').textContent = `${s.wallet.epiccoin.toLocaleString()} EC`;
  document.getElementById('walletPigment').textContent = `${s.wallet.pigment.toLocaleString()} PG`;
  document.getElementById('walletVoltcoin').textContent = `${s.wallet.voltcoin.toFixed(1)} VC`;
  const skuList = document.getElementById('skuList');
  skuList.innerHTML = '';
  for (const sku of s.purchasedSkus) {
    const tag = document.createElement('span');
    tag.className = 'sku-tag';
    tag.textContent = sku;
    skuList.appendChild(tag);
  }

  // Cloud & Handoff view
  document.getElementById('workerUrlInput').value = state.workerUrl;
  document.getElementById('installDirInput').value = state.installDir;
  document.getElementById('handoffPreview').textContent = buildHandoffArgs(game);

  renderConsole();
}

// Event Wiring
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});
document.getElementById('openAuthBtn').addEventListener('click', () => switchView('account'));
document.getElementById('loginGoogleBtn').addEventListener('click', () => signInProvider('google', false));
document.getElementById('linkGoogleBtn').addEventListener('click', () => signInProvider('google', true));
document.getElementById('loginEpicBtn').addEventListener('click', () => signInProvider('epic', false));
document.getElementById('linkEpicBtn').addEventListener('click', () => signInProvider('epic', true));
document.getElementById('signOutBtn').addEventListener('click', signOutAll);

document.getElementById('launchBtn').addEventListener('click', () => {
  const game = selectedGame();
  if (!state.session.signedIn) {
    appendLog(`Launching ${game.title} in offline Nomad mode (sign in on Account tab for shared SSO).`);
  } else {
    appendLog(`Writing ${state.installDir}\\Shared\\FrontierSession.handoff for ${state.session.canonicalAccountId}...`);
    appendLog(`Spawning ${game.executable} with shared Launcher credentials ->\n${buildHandoffArgs(game)}`);
  }
});

document.getElementById('checkUpdateBtn').addEventListener('click', () => {
  const game = selectedGame();
  simulateProgress(`Querying Cloudflare R2 manifest for ${game.title}...`, `${game.title} is up to date (${game.version}).`);
});

document.getElementById('verifyFilesBtn').addEventListener('click', () => {
  const game = selectedGame();
  simulateProgress(`Verifying FNV-1a checksum on ${game.saveFile}...`, `${game.saveFile} verified (rev ${state.session.profileRevision}).`);
});

document.getElementById('simulateCheckoutBtn').addEventListener('click', () => {
  if (!state.session.signedIn) {
    appendLog('Sign in first so Xsolla webhook credits a canonical account.');
    return;
  }
  state.session.wallet.epiccoin += 12000;
  if (!state.session.purchasedSkus.includes('epiccoin_pack_small')) {
    state.session.purchasedSkus.push('epiccoin_pack_small');
  }
  state.session.profileRevision += 1;
  appendLog(`Simulated Xsolla payment webhook -> +12,000 EC granted to ${state.session.canonicalAccountId} (shared across all games).`);
  saveState();
  renderAll();
});

document.getElementById('redeemDemoBtn').addEventListener('click', () => {
  if (!state.session.signedIn) {
    appendLog('Sign in first to redeem FRONTIER-ALPHA.');
    return;
  }
  if (!state.session.purchasedSkus.includes('cluster_apex')) {
    state.session.purchasedSkus.push('cluster_apex');
    state.session.wallet.credits += 5000;
    state.session.profileRevision += 1;
    appendLog(`Code FRONTIER-ALPHA redeemed on ${state.session.canonicalAccountId} (+5,000 CR, cluster_apex).`);
  } else {
    appendLog('Code FRONTIER-ALPHA already redeemed on this canonical account.');
  }
  saveState();
  renderAll();
});

document.getElementById('fetchManifestBtn').addEventListener('click', () => {
  state.workerUrl = document.getElementById('workerUrlInput').value;
  state.installDir = document.getElementById('installDirInput').value || 'C:\\FrontierGames';
  saveState();
  loadManifest();
});

document.getElementById('clearConsoleBtn').addEventListener('click', () => {
  state.logs = [];
  saveState();
  renderConsole();
});

loadManifest();
renderAll();
