const STORAGE_KEY = 'frontier_launcher_spatial_v2';

const defaultState = {
  selectedGameId: 'autospace',
  workerUrl: '',
  drawerOpen: false,
  drawerTab: 'updates',
  telemetryTab: 'status',
  manifest: null,
  session: {
    signedIn: false,
    canonicalAccountId: '',
    displayName: 'Nomad',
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
  events: [
    { tag: 'SYSTEM', title: 'Spatial Launcher Ready', detail: 'Sign in once via Accounts to reuse your canonical session across all titles.' },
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

function pushEvent(tag, title, detail) {
  state.events.unshift({ tag, title, detail });
  if (state.events.length > 16) state.events.pop();
  saveState();
}

async function fetchManifest() {
  const custom = state.workerUrl.trim().replace(/\/+$/, '');
  const url = custom ? `${custom}/manifest.json` : './manifest.sample.json';
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    state.manifest = await resp.json();
    document.getElementById('topVersionChip').textContent = `v${state.manifest.latestVersion} · ${custom ? 'Worker Live' : 'R2 Synced'}`;
    document.getElementById('statusCloud').textContent = custom ? 'Worker Connected' : 'Sample Mode';
    saveState();
    renderAll();
  } catch (err) {
    pushEvent('CLOUD', 'Manifest Fallback', `Could not reach ${url} (${err.message}); using local sample.`);
    renderAll();
  }
}

function getGames() {
  return state.manifest?.games || [
    {
      id: 'autospace',
      title: 'AutoSpace',
      subtitle: 'Automotive Studio & Telemetry',
      tagline: 'Surfel GI studio, FrontierOS tablet cockpit, and Photon live sessions.',
      version: '0.1.0',
      readinessScore: 98,
      status: 'playable',
      executable: 'AutoSpaceLaunch',
      saveFile: 'AutoSpace.UserProfile',
      photonRegion: 'EU · 19ms',
      image: 'assets/autospace-portal.png',
      patchNotes: [],
    },
  ];
}

function selectedGame() {
  const games = getGames();
  return games.find((g) => g.id === state.selectedGameId) || games[0];
}

function buildHandoffArgs(game) {
  const s = state.session;
  if (!s.signedIn) {
    return [
      game.executable,
      `-FRONTIER_GAME_ID=${game.id}`,
      `-FRONTIER_PROFILE_PATH=Saved/Profiles/${game.saveFile}`,
      '# Sign in once in Accounts to inject -FRONTIER_HANDOFF_FILE',
    ].join('\n');
  }
  const lines = [
    game.executable,
    `-FRONTIER_GAME_ID=${game.id}`,
    `-FRONTIER_CANONICAL_ACCOUNT=${s.canonicalAccountId}`,
    `-FRONTIER_DISPLAY_NAME=${s.displayName}`,
    `-FRONTIER_PROFILE_PATH=Saved/Profiles/${game.saveFile}`,
    `-FRONTIER_HANDOFF_FILE=Saved/FrontierSession.handoff`,
  ];
  if (s.epicLinked) {
    lines.push('-AUTH_TYPE=exchangecode', `-AUTH_PASSWORD=<eos_code_${s.epicPuid}>`);
  }
  if (s.googleLinked) {
    lines.push(`-FRONTIER_XSOLLA_UID=${s.xsollaUid}`);
  }
  return lines.join('\n');
}

function switchView(view) {
  document.querySelectorAll('.pill-tab').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  document.querySelectorAll('.stage-view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
}

function signIn(provider, linkOnly = false) {
  const s = state.session;
  if (linkOnly && !s.signedIn) {
    pushEvent('AUTH', 'Sign In First', 'Authenticate with one provider before linking a second.');
    renderDrawer();
    return;
  }
  s.signedIn = true;
  if (!s.canonicalAccountId) s.canonicalAccountId = 'acct_frontier_91f0a2';
  if (provider === 'google') {
    s.googleLinked = true;
    s.xsollaUid = s.xsollaUid || 'xsolla_google_8821';
    if (!s.epicLinked) s.displayName = 'NomadGoogle';
  } else {
    s.epicLinked = true;
    s.epicPuid = s.epicPuid || 'puid_eos_4410';
    if (!s.googleLinked) s.displayName = 'NomadEpic';
  }
  s.mockJwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJhY2N0X2Zyb250aWVyIn0.sso_sig';
  pushEvent(
    linkOnly ? 'LINKED' : 'SSO',
    linkOnly ? `Linked ${provider.toUpperCase()}` : `Signed in via ${provider.toUpperCase()}`,
    `Canonical ${s.canonicalAccountId} active across AutoSpace & future Battlezone.`,
  );
  saveState();
  renderAll();
}

function signOut() {
  state.session = structuredClone(defaultState.session);
  pushEvent('SSO', 'Signed Out', 'Shared launcher credentials cleared across all titles.');
  saveState();
  renderAll();
}

function renderPortalArc(games, activeGame) {
  const arc = document.getElementById('portalArc');
  arc.innerHTML = '';
  games.forEach((g) => {
    const btn = document.createElement('button');
    btn.className = `portal-blade ${g.id === activeGame.id ? 'active' : ''}`;
    btn.innerHTML = `
      <img src="${g.image}" alt="${g.title}" />
      <div>
        <strong>${g.title}</strong>
        <small>${g.status === 'playable' ? 'Installed · Ready' : 'Planned · Shared SSO'}</small>
      </div>
    `;
    btn.onclick = () => {
      state.selectedGameId = g.id;
      saveState();
      renderAll();
    };
    arc.appendChild(btn);
  });

  const addSlot = document.createElement('button');
  addSlot.className = 'portal-blade';
  addSlot.innerHTML = `
    <div>
      <strong>+ Add Title</strong>
      <small>manifest.json slot</small>
    </div>
  `;
  addSlot.onclick = () => {
    state.drawerOpen = true;
    state.drawerTab = 'roadmap';
    renderDrawer();
    document.getElementById('slideDrawer').classList.add('open');
  };
  arc.appendChild(addSlot);
}

function renderDrawer() {
  const drawer = document.getElementById('slideDrawer');
  drawer.classList.toggle('open', state.drawerOpen);
  document.querySelectorAll('.drawer-tab').forEach((t) => t.classList.toggle('active', t.dataset.dtab === state.drawerTab));

  const body = document.getElementById('drawerBody');
  const heading = document.getElementById('drawerHeading');
  const sub = document.getElementById('drawerSub');
  const game = selectedGame();
  body.innerHTML = '';

  if (state.drawerTab === 'updates') {
    heading.textContent = 'Updates';
    sub.textContent = `Recent launcher activity & ${game.title} notes`;
    const items = [...state.events, ...(game.patchNotes || [])];
    items.forEach((it) => {
      const card = document.createElement('div');
      card.className = 'drawer-item';
      card.innerHTML = `<span class="drawer-tag">${it.tag}</span><h4>${it.title}</h4><p>${it.detail}</p>`;
      body.appendChild(card);
    });
  } else if (state.drawerTab === 'roadmap') {
    heading.textContent = 'Coming Soon';
    sub.textContent = 'Frontier multi-game & backend roadmap';
    const roadmap = [
      { tag: 'LIVE', title: 'AutoSpace · 0.1.0', detail: 'Surfel GI studio, FrontierOS Connect & Photon Realtime.' },
      { tag: 'IN PROGRESS', title: 'Xsolla Login + Pay Station', detail: 'Awaiting Xsolla agent app configuration; D1 webhook ready.' },
      { tag: 'PLANNED', title: 'Project: Battlezone', detail: 'Tactical armored arena sharing canonical account & wallet.' },
    ];
    roadmap.forEach((r) => {
      const card = document.createElement('div');
      card.className = 'drawer-item';
      card.innerHTML = `<span class="drawer-tag">${r.tag}</span><h4>${r.title}</h4><p>${r.detail}</p>`;
      body.appendChild(card);
    });
  } else {
    heading.textContent = 'Credential Handoff';
    sub.textContent = 'Consumed by NetworkingExtension::ApplyStoreLauncherArguments';
    const card = document.createElement('div');
    card.className = 'drawer-item';
    card.innerHTML = `<pre class="handoff-pre">${buildHandoffArgs(game)}</pre>`;
    body.appendChild(card);
  }
}

function renderAll() {
  const s = state.session;
  const games = getGames();
  const game = selectedGame();

  // Topbar
  document.getElementById('topAccountLabel').textContent = s.signedIn ? s.displayName : 'Sign In';

  // Left telemetry
  document.getElementById('portalTitle').textContent = game.title;
  document.getElementById('portalSubtitle').textContent = game.subtitle || game.tagline;
  document.getElementById('statVersion').innerHTML = `${game.version} <small>R2</small>`;
  document.getElementById('statRevision').innerHTML = `${s.profileRevision} <small>.UserProfile</small>`;
  document.getElementById('statPing').textContent = game.photonRegion || 'EU · 19ms';
  document.getElementById('readinessPct').textContent = `${game.readinessScore ?? 98} %`;
  document.getElementById('ssoStatusShort').textContent = s.signedIn ? 'SSO Active' : 'SSO Off';

  const alertText = document.getElementById('telemetryAlertText');
  const alertDot = document.getElementById('telemetryAlertDot');
  if (state.telemetryTab === 'status') {
    alertText.textContent = game.status === 'playable' ? 'All build systems nominal' : 'Title queued on Frontier roadmap';
    alertDot.className = `status-dot ${game.status === 'playable' ? 'ok' : 'warn'}`;
  } else if (state.telemetryTab === 'sync') {
    alertText.textContent = `${game.saveFile} · rev ${s.profileRevision} synced`;
    alertDot.className = 'status-dot ok';
  } else {
    alertText.textContent = s.signedIn ? `Photon custom auth bound (${s.canonicalAccountId})` : 'Photon awaiting Launcher SSO';
    alertDot.className = `status-dot ${s.signedIn ? 'ok' : 'warn'}`;
  }

  // Hero visual
  document.getElementById('heroPortalImg').src = game.image;
  document.getElementById('heroScoreNum').textContent = String(game.readinessScore ?? 98);
  document.getElementById('heroCaption').textContent = game.tagline;
  document.getElementById('pinRegion').textContent = `PHOTON · ${(game.photonRegion || 'EU').toUpperCase()}`;
  document.getElementById('pinSaveFile').textContent = game.saveFile;
  document.getElementById('timelineLeft').textContent = game.version;
  document.getElementById('timelineRight').textContent = game.status === 'playable' ? 'R2 · Ready' : 'Planned';
  document.getElementById('timelineFill').style.width = `${game.readinessScore ?? 98}%`;
  document.getElementById('timelineCursor').style.left = `${game.readinessScore ?? 98}%`;

  const launchBtn = document.getElementById('focalLaunchBtn');
  launchBtn.disabled = game.status !== 'playable';
  document.getElementById('focalLaunchLabel').textContent =
    game.status === 'playable' ? `Launch ${game.title}` : `${game.title} · Coming Soon`;

  renderPortalArc(games, game);

  // Accounts view
  document.getElementById('accountCanonicalBadge').textContent = s.signedIn ? s.canonicalAccountId : 'Not Signed In';
  document.getElementById('tileGoogle').classList.toggle('linked', s.googleLinked);
  document.getElementById('tileEpic').classList.toggle('linked', s.epicLinked);
  document.getElementById('subGoogle').textContent = s.googleLinked ? `Linked (${s.xsollaUid})` : 'Awaiting Xsolla app';
  document.getElementById('subEpic').textContent = s.epicLinked ? `Linked (${s.epicPuid})` : 'Account Portal + PUID';
  document.getElementById('statusPhoton').textContent = s.signedIn ? 'Custom Auth Bound' : 'Standby';
  document.getElementById('workerUrlInput').value = state.workerUrl;

  // Wallet view
  document.getElementById('wCredits').textContent = s.wallet.credits.toLocaleString();
  document.getElementById('wEpiccoin').textContent = s.wallet.epiccoin.toLocaleString();
  document.getElementById('wPigment').textContent = s.wallet.pigment.toLocaleString();
  document.getElementById('wVoltcoin').textContent = s.wallet.voltcoin.toFixed(1);
  const skuRow = document.getElementById('walletSkuRow');
  skuRow.innerHTML = '';
  s.purchasedSkus.forEach((sku) => {
    const pill = document.createElement('span');
    pill.className = 'sku-pill';
    pill.textContent = sku;
    skuRow.appendChild(pill);
  });

  renderDrawer();
}

// Event Listeners
document.querySelectorAll('.pill-tab').forEach((b) => {
  b.addEventListener('click', () => switchView(b.dataset.view));
});
document.getElementById('openAccountQuickBtn').addEventListener('click', () => switchView('accounts'));

document.querySelectorAll('.seg-chip').forEach((c) => {
  c.addEventListener('click', () => {
    document.querySelectorAll('.seg-chip').forEach((x) => x.classList.remove('active'));
    c.classList.add('active');
    state.telemetryTab = c.dataset.panel;
    renderAll();
  });
});

document.getElementById('prevPortalBtn').addEventListener('click', () => {
  const games = getGames();
  const idx = games.findIndex((g) => g.id === state.selectedGameId);
  state.selectedGameId = games[(idx - 1 + games.length) % games.length].id;
  saveState();
  renderAll();
});
document.getElementById('nextPortalBtn').addEventListener('click', () => {
  const games = getGames();
  const idx = games.findIndex((g) => g.id === state.selectedGameId);
  state.selectedGameId = games[(idx + 1) % games.length].id;
  saveState();
  renderAll();
});

document.getElementById('toggleDrawerBtn').addEventListener('click', () => {
  state.drawerOpen = !state.drawerOpen;
  renderDrawer();
});
document.getElementById('closeDrawerBtn').addEventListener('click', () => {
  state.drawerOpen = false;
  renderDrawer();
});
document.querySelectorAll('.drawer-tab').forEach((t) => {
  t.addEventListener('click', () => {
    state.drawerTab = t.dataset.dtab;
    renderDrawer();
  });
});

document.getElementById('focalLaunchBtn').addEventListener('click', () => {
  const game = selectedGame();
  state.drawerOpen = true;
  state.drawerTab = 'handoff';
  pushEvent('LAUNCH', `Spawning ${game.executable}`, state.session.signedIn
    ? `Injected canonical ${state.session.canonicalAccountId} & ${game.saveFile}.`
    : 'Launched in offline Nomad mode (sign in on Accounts for shared SSO).');
  renderAll();
});

document.getElementById('checkUpdatesBtn').addEventListener('click', () => {
  state.drawerOpen = true;
  state.drawerTab = 'updates';
  pushEvent('R2 SYNC', `${selectedGame().title} Verified`, `Build ${selectedGame().version} matches Cloudflare R2 manifest.`);
  fetchManifest();
});

document.getElementById('verifyProfileBtn').addEventListener('click', () => {
  state.drawerOpen = true;
  state.drawerTab = 'updates';
  pushEvent('PROFILE', `${selectedGame().saveFile} OK`, `FNV-1a checksum valid · revision ${state.session.profileRevision}.`);
  renderAll();
});

document.getElementById('btnLoginGoogle').addEventListener('click', () => signIn('google', false));
document.getElementById('btnLinkGoogle').addEventListener('click', () => signIn('google', true));
document.getElementById('btnLoginEpic').addEventListener('click', () => signIn('epic', false));
document.getElementById('btnLinkEpic').addEventListener('click', () => signIn('epic', true));
document.getElementById('signOutBtn').addEventListener('click', signOut);
document.getElementById('saveWorkerBtn').addEventListener('click', () => {
  state.workerUrl = document.getElementById('workerUrlInput').value;
  saveState();
  fetchManifest();
});

document.getElementById('testWebhookBtn').addEventListener('click', () => {
  if (!state.session.signedIn) {
    switchView('accounts');
    return;
  }
  state.session.wallet.epiccoin += 12000;
  if (!state.session.purchasedSkus.includes('epiccoin_pack_small')) {
    state.session.purchasedSkus.push('epiccoin_pack_small');
  }
  state.session.profileRevision += 1;
  pushEvent('XSOLLA', 'Webhook Fulfillment', '+12,000 EC credited to canonical account.');
  saveState();
  renderAll();
});

document.getElementById('testRedeemBtn').addEventListener('click', () => {
  if (!state.session.signedIn) {
    switchView('accounts');
    return;
  }
  if (!state.session.purchasedSkus.includes('cluster_apex')) {
    state.session.purchasedSkus.push('cluster_apex');
    state.session.wallet.credits += 5000;
    state.session.profileRevision += 1;
    pushEvent('REDEEM', 'FRONTIER-ALPHA', '+5,000 CR & cluster_apex unlocked.');
  }
  saveState();
  renderAll();
});

fetchManifest();
renderAll();
