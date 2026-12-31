/*
============================================================================================================================================
🏦 VaultInteraction.js — PixelCoin Obsidian Native Desktop & Android App (Structured App Rail + Tight Banking Pane + Pure Black 3D Stage)
============================================================================================================================================
*/

import {
    BANK_CONTACTS,
    CARD_CATALOGUE,
    CURRENCY_CATALOGUE,
    FindEntryById,
    TOP_UP_PACKS
} from './VaultCatalogue.js?v=11';
import { PedestalRasterizer } from './PedestalRasterizer.js?v=11';

const ICONS = {
    home: '<svg class="icon-svg" viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    cards: '<svg class="icon-svg" viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M2.5 10h19"/><path d="M6.5 14.5h4"/></svg>',
    mint: '<svg class="icon-svg" viewBox="0 0 24 24"><polygon points="12 2 20 6.5 20 17.5 12 22 4 17.5 4 6.5 12 2"/><path d="M12 22V12"/><path d="m20 6.5-8 5.5-8-5.5"/></svg>',
    vault: '<svg class="icon-svg" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5V7M12 17v-1.5M15.5 12H17M7 12h1.5"/></svg>',
    ticket: '<svg class="icon-svg" viewBox="0 0 24 24"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M13 6v12" stroke-dasharray="2.5 2.5"/></svg>',
    plus: '<svg class="icon-svg" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    up: '<svg class="icon-svg" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    down: '<svg class="icon-svg" viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    arrowLeft: '<svg class="icon-svg" style="width:16px;height:16px;" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    arrowRight: '<svg class="icon-svg" style="width:15px;height:15px;" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    chevDown: '<svg class="icon-svg" style="width:13px;height:13px;" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    eye: '<svg class="icon-svg" style="width:15px;height:15px;" viewBox="0 0 24 24"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    eyeOff: '<svg class="icon-svg" style="width:15px;height:15px;" viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 10.6a2.5 2.5 0 0 0 3.4 3.4"/><path d="M6.7 6.7C4 8.5 2 12 2 12s3.8 6.5 10 6.5a9.6 9.6 0 0 0 4.6-1.2"/></svg>',
    bull: '<svg class="icon-svg" viewBox="0 0 24 24"><path d="M5 7c0 3 2 5 4 5h6c2 0 4-2 4-5"/><path d="M8 12l1.5 6.5h5L16 12"/><circle cx="10.2" cy="14.2" r="0.6"/><circle cx="13.8" cy="14.2" r="0.6"/></svg>',
    download: '<svg class="icon-svg" style="width:15px;height:15px;" viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/></svg>',
    share: '<svg class="icon-svg" style="width:15px;height:15px;" viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>'
};

// =========================================================================================================================================
// LIVE BANKING, 3D VAULT & RECEIPT STATE (0% INTEREST · FULL BALANCE PORTABILITY)
// =========================================================================================================================================
const bankState = {
    route: 'home', // 'home' | 'cards' | 'mint' | 'vault' | 'receipts' | 'deposit' | 'send'
    displayCurrency: 'PX', // 'PX' | 'USD'
    hideBalance: false,
    cardFilter: 'all',
    mintFilter: 'all',
    selectedCardId: 'metal-tungsten',
    selectedCurrencyId: 'chip-emerald-hex',
    billingCadence: 'monthly',
    selectedTopUpPackId: 'pack-1500',
    mintQuantity: 1,
    cardholderName: 'SULTAN ALADIN',

    liquidPx: 1850,
    ownedCardIds: [],
    subscribedCardId: null,
    activeCardId: null,
    vaultInventory: {
        'chip-jade-hex': 2,
        'chip-emerald-hex': 2,
        'chip-ruby-hex': 1,
        'coin-square-hole': 2,
        'coin-jade-disc': 1,
        'coin-bullion': 1,
        'coin-iridescent': 1
    },

    selectedContactId: BANK_CONTACTS[0].id,
    transferAmountPx: 250,

    isPortrait: false,
    autoSpin: false,
    flameIntensity: 1.05,
    spendDepth: 0.54,
    usageFrequency: 0.68,

    receiptModalOpen: false,
    receiptTab: 'latest',
    activeReceiptId: 'PX9090',
    receiptSeq: 9091,
    receipts: [
        {
            id: 'PX9090',
            heading: 'Treasury Mint Receipt',
            fromCode: 'MNT',
            fromLabel: 'PixelCoin Mint',
            toCode: 'VLT',
            toLabel: 'Personal 3D Vault',
            time: '10:15 AM',
            date: '17.12.26',
            col2Label: 'Items',
            col2Val: '5× Gem Hex',
            col3Label: 'Tier',
            col3Val: 'Precious',
            row2Col2Label: 'Credited',
            row2Col2Val: '+1,650 PX',
            row2Col3Label: 'Interest',
            row2Col3Val: '0% Free',
            summary: 'Minted 2× Jade, 2× Emerald & 1× Ruby Hex into 3D Vault'
        },
        {
            id: 'PX9084',
            heading: 'Deposit Receipt',
            fromCode: 'USD',
            fromLabel: 'Direct Deposit',
            toCode: 'LIQ',
            toLabel: 'Liquid Account',
            time: '09:12 AM',
            date: '16.12.26',
            col2Label: 'Method',
            col2Val: 'Instant Wire',
            col3Label: 'Fee',
            col3Val: '$0.00',
            row2Col2Label: 'Amount',
            row2Col2Val: '+1,850 PX',
            row2Col3Label: 'Interest',
            row2Col3Val: '0% Free',
            summary: 'Deposited 1,850 PX into Liquid Account'
        }
    ]
};

const dom = {
    appRail: document.getElementById('app-rail'),
    paneTopbar: document.getElementById('pane-topbar'),
    paneScroll: document.getElementById('pane-scroll'),
    stage: document.getElementById('three-stage'),
    vpEyebrow: document.getElementById('vp-eyebrow'),
    vpTitle: document.getElementById('vp-title'),
    vpSliders: document.getElementById('vp-sliders'),
    vpFilters: document.getElementById('vp-filters'),
    vpStrip: document.getElementById('vp-strip'),
    btnFlip: document.getElementById('btn-flip'),
    btnPortrait: document.getElementById('btn-portrait'),
    btnSpin: document.getElementById('btn-spin'),
    receiptModal: document.getElementById('receipt-modal'),
    toast: document.getElementById('toast-banner')
};

const pedestal = new PedestalRasterizer(dom.stage);
pedestal.SetStageFraming(0.0, 0.94);
let toastTimer = null;

// =========================================================================================================================================
// HELPERS & RECEIPT ENGINE
// =========================================================================================================================================
function FormatUsd(n)
{
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function FormatTimeNow()
{
    const d = new Date();
    let h = d.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${ampm}`;
}

function FormatDateNow()
{
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getFullYear()).slice(-2)}`;
}

function GetActiveCard()
{
    return bankState.activeCardId ? FindEntryById(bankState.activeCardId) : null;
}

function ComputeVaultStats()
{
    let totalPieces = 0;
    let totalVaultPx = 0;
    CURRENCY_CATALOGUE.forEach((p) =>
    {
        const q = bankState.vaultInventory[p.id] || 0;
        totalPieces += q;
        totalVaultPx += q * p.pxValue;
    });
    return { totalPieces, totalVaultPx };
}

function ComputeNetWorthPx()
{
    return bankState.liquidPx + ComputeVaultStats().totalVaultPx;
}

function GetEffectiveBonusPct(card)
{
    if (!card) return 0;
    return card.id === 'gem-emerald' ? Math.round(card.topUpBonusPct + bankState.spendDepth * 14) : card.topUpBonusPct;
}

function FormatDisplayParts(pxAmount)
{
    if (bankState.hideBalance) return { whole: '••••••', dec: '' };
    if (bankState.displayCurrency === 'USD')
    {
        const [w, d] = (pxAmount / 100).toFixed(2).split('.');
        return { whole: `$${Number(w).toLocaleString('en-US')}`, dec: `.${d}` };
    }
    return { whole: pxAmount.toLocaleString('en-US'), dec: '.00' };
}

function FormatCompact(pxAmount)
{
    if (bankState.hideBalance) return '••••';
    if (bankState.displayCurrency === 'USD') return FormatUsd(pxAmount / 100);
    return `${pxAmount.toLocaleString('en-US')} PX`;
}

function ShowToast(msg)
{
    dom.toast.textContent = msg;
    dom.toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('is-visible'), 2800);
}

function BuildBarcodeSvg(seedStr)
{
    let hash = 2166136261;
    for (let i = 0; i < seedStr.length; i++)
    {
        hash ^= seedStr.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const bars = [];
    let x = 2;
    for (let i = 0; i < 42 && x < 274; i++)
    {
        hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
        const w = 1.6 + ((hash >>> 0) % 5) * 1.15;
        const gap = 1.6 + (((hash >>> 8) & 7) % 4) * 1.0;
        bars.push(`<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="48" fill="#111111" />`);
        x += w + gap;
    }
    return `<svg class="ticket-barcode" viewBox="0 0 278 48" preserveAspectRatio="none">${bars.join('')}</svg>`;
}

function BuildTicketCardHtml(rcpt)
{
    return `
        <div class="ticket-card">
            <div class="ticket-upper">
                <div>
                    <div class="ticket-num-lbl">Receipt number</div>
                    <div class="ticket-num-val">${rcpt.id}</div>
                </div>
                <div class="ticket-route">
                    <div>
                        <div class="ticket-code">${rcpt.fromCode}</div>
                        <div class="ticket-sub">${rcpt.fromLabel}</div>
                    </div>
                    <div class="ticket-route-arrow">${ICONS.arrowRight}</div>
                    <div class="ticket-route-right">
                        <div class="ticket-code">${rcpt.toCode}</div>
                        <div class="ticket-sub">${rcpt.toLabel}</div>
                    </div>
                </div>
                <div class="ticket-grid">
                    <div><div class="ticket-cell-lbl">Time</div><div class="ticket-cell-val">${rcpt.time}</div></div>
                    <div><div class="ticket-cell-lbl">${rcpt.col2Label}</div><div class="ticket-cell-val">${rcpt.col2Val}</div></div>
                    <div><div class="ticket-cell-lbl">${rcpt.col3Label}</div><div class="ticket-cell-val">${rcpt.col3Val}</div></div>
                    <div><div class="ticket-cell-lbl">Date</div><div class="ticket-cell-val">${rcpt.date}</div></div>
                    <div><div class="ticket-cell-lbl">${rcpt.row2Col2Label}</div><div class="ticket-cell-val">${rcpt.row2Col2Val}</div></div>
                    <div><div class="ticket-cell-lbl">${rcpt.row2Col3Label}</div><div class="ticket-cell-val">${rcpt.row2Col3Val}</div></div>
                </div>
            </div>
            <div class="ticket-tear"><div class="ticket-dash"></div></div>
            <div class="ticket-lower">
                ${BuildBarcodeSvg(rcpt.id + rcpt.summary)}
                <div class="ticket-serial-foot">PIXELCOIN PRIVATE BANK · ${rcpt.id}</div>
            </div>
        </div>
    `;
}

function DownloadReceiptPng(rcpt)
{
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 980;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#080808';
    ctx.fillRect(0, 0, 720, 980);

    const x = 60, y = 70, w = 600, h = 840, r = 34;
    ctx.fillStyle = '#f9f9f7';
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#77777c';
    ctx.font = '500 22px Inter, sans-serif';
    ctx.fillText('Receipt number', 105, 145);
    ctx.fillStyle = '#111111';
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText(rcpt.id, 105, 188);

    ctx.font = '700 56px "Space Grotesk", sans-serif';
    ctx.fillText(rcpt.fromCode, 105, 290);
    ctx.textAlign = 'right';
    ctx.fillText(rcpt.toCode, 615, 290);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#77777c';
    ctx.font = '600 34px Inter, sans-serif';
    ctx.fillText('→', 360, 286);

    ctx.textAlign = 'left';
    ctx.font = '400 22px Inter, sans-serif';
    ctx.fillText(rcpt.fromLabel, 105, 326);
    ctx.textAlign = 'right';
    ctx.fillText(rcpt.toLabel, 615, 326);

    ctx.textAlign = 'left';
    const cell = (cx, cy, l, v) =>
    {
        ctx.fillStyle = '#77777c';
        ctx.font = '500 20px Inter, sans-serif';
        ctx.fillText(l, cx, cy);
        ctx.fillStyle = '#111111';
        ctx.font = '700 26px Inter, sans-serif';
        ctx.fillText(v, cx, cy + 36);
    };
    cell(105, 420, 'Time', rcpt.time);
    cell(300, 420, rcpt.col2Label, rcpt.col2Val);
    cell(480, 420, rcpt.col3Label, rcpt.col3Val);
    cell(105, 530, 'Date', rcpt.date);
    cell(300, 530, rcpt.row2Col2Label, rcpt.row2Col2Val);
    cell(480, 530, rcpt.row2Col3Label, rcpt.row2Col3Val);

    ctx.strokeStyle = '#cfcfd4';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(85, 650);
    ctx.lineTo(635, 650);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#080808';
    ctx.beginPath();
    ctx.arc(60, 650, 24, 0, Math.PI * 2);
    ctx.arc(660, 650, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111111';
    let hash = 2166136261;
    for (let i = 0; i < rcpt.id.length; i++) hash = Math.imul(hash ^ rcpt.id.charCodeAt(i), 16777619);
    let bx = 110;
    for (let i = 0; i < 44 && bx < 600; i++)
    {
        hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
        const bw = 3 + ((hash >>> 0) % 5) * 2.2;
        const bg = 3 + (((hash >>> 8) & 7) % 4) * 2.0;
        ctx.fillRect(bx, 700, bw, 120);
        bx += bw + bg;
    }

    ctx.fillStyle = '#75757d';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`PIXELCOIN PRIVATE BANK · ${rcpt.id} · 0% INTEREST`, 360, 868);

    const a = document.createElement('a');
    a.download = `PixelCoin-Receipt-${rcpt.id}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    ShowToast(`Saved PixelCoin-Receipt-${rcpt.id}.png`);
}

function ShareReceipt(rcpt)
{
    const text = `PixelCoin Receipt ${rcpt.id} | ${rcpt.fromCode} → ${rcpt.toCode} | ${rcpt.summary} (${rcpt.row2Col2Val}) | ${rcpt.date} ${rcpt.time}`;
    if (navigator.clipboard && navigator.clipboard.writeText)
    {
        navigator.clipboard.writeText(text).catch(() => {});
    }
    ShowToast(`Copied receipt ${rcpt.id} to clipboard.`);
}

function RecordAndOpenReceipt(spec)
{
    const id = `PX${bankState.receiptSeq++}`;
    const rcpt = { id, time: FormatTimeNow(), date: FormatDateNow(), ...spec };
    bankState.receipts.unshift(rcpt);
    bankState.activeReceiptId = id;
    bankState.receiptTab = 'latest';
    bankState.receiptModalOpen = true;
    RenderAll();
    RenderReceiptModal();
}

function CancelActiveSubscription(silent)
{
    if (!bankState.subscribedCardId) return null;
    const prev = FindEntryById(bankState.subscribedCardId);
    bankState.ownedCardIds = bankState.ownedCardIds.filter((id) => id !== prev.id);
    bankState.subscribedCardId = null;
    if (bankState.activeCardId === prev.id)
    {
        bankState.activeCardId = bankState.ownedCardIds.includes('metal-carbon') ? 'metal-carbon' : null;
    }
    if (!silent)
    {
        RecordAndOpenReceipt({
            heading: 'Plan Cancellation Receipt',
            fromCode: prev.name.slice(0, 3).toUpperCase(),
            fromLabel: `${prev.name} Plan`,
            toCode: 'KEPT',
            toLabel: 'Balance Preserved',
            col2Label: 'Action',
            col2Val: 'Cancelled',
            col3Label: 'Monthly',
            col3Val: '$0.00',
            row2Col2Label: 'Balance Kept',
            row2Col2Val: `${ComputeNetWorthPx().toLocaleString()} PX`,
            row2Col3Label: 'Interest',
            row2Col3Val: '0% Free',
            summary: `Cancelled ${prev.name} subscription while preserving 100% of balance`
        });
    }
    return prev;
}

// =========================================================================================================================================
// NAVIGATION RAIL (DESKTOP LEFT RAIL / ANDROID BOTTOM TAB BAR)
// =========================================================================================================================================
function RenderRail()
{
    const items = [
        { id: 'home', label: 'Home', icon: ICONS.home },
        { id: 'cards', label: 'Cards', icon: ICONS.cards },
        { id: 'mint', label: 'Mint', icon: ICONS.mint },
        { id: 'vault', label: 'Vault', icon: ICONS.vault },
        { id: 'receipts', label: 'Receipts', icon: ICONS.ticket, dot: true }
    ];
    const activeTab = (bankState.route === 'deposit' || bankState.route === 'send') ? 'home' : bankState.route;

    dom.appRail.innerHTML = `
        <button class="rail-brand" data-route="home" title="PixelCoin Home">${ICONS.bull}</button>
        <div class="rail-nav">
            ${items.map((it) => `
                <button class="rail-btn ${activeTab === it.id ? 'is-active' : ''}" data-route="${it.id}">
                    ${it.icon}
                    <span>${it.label}</span>
                    ${it.dot ? '<span class="rail-badge-dot"></span>' : ''}
                </button>
            `).join('')}
        </div>
        <div class="rail-footer">
            <div class="rail-avatar" title="${bankState.cardholderName}">SA</div>
        </div>
    `;

    dom.appRail.querySelectorAll('[data-route]').forEach((b) =>
    {
        b.addEventListener('click', () => Navigate(b.dataset.route));
    });
}

// =========================================================================================================================================
// BANKING PANE TOP BAR & VIEWS (TIGHT NATIVE APP DENSITY)
// =========================================================================================================================================
function RenderTopbar()
{
    const titles = {
        home: 'PixelCoin Wallet',
        cards: 'Cards & Plans',
        mint: 'Mint & Bullion',
        vault: 'My 3D Vault',
        receipts: 'Receipts',
        deposit: 'Deposit Balance',
        send: 'Send Pixel Coins'
    };
    const isSub = bankState.route === 'deposit' || bankState.route === 'send';

    dom.paneTopbar.innerHTML = `
        <div class="topbar-left">
            ${isSub ? `<button class="topbar-back" id="btn-back-home" title="Back">${ICONS.arrowLeft}</button>` : ''}
            <span class="topbar-title">${titles[bankState.route] || 'PixelCoin'}</span>
        </div>
        <div class="topbar-right">
            <button class="eye-icon-btn" id="btn-toggle-eye" title="Hide / Show Balance">
                ${bankState.hideBalance ? ICONS.eyeOff : ICONS.eye}
            </button>
            <button class="currency-pill-btn" id="btn-toggle-cur" title="Switch PX / USD">
                ${ICONS.chevDown}
                <span>${bankState.displayCurrency}</span>
            </button>
        </div>
    `;

    const backBtn = dom.paneTopbar.querySelector('#btn-back-home');
    if (backBtn) backBtn.addEventListener('click', () => Navigate('home'));
    dom.paneTopbar.querySelector('#btn-toggle-eye').addEventListener('click', () =>
    {
        bankState.hideBalance = !bankState.hideBalance;
        RenderPane();
        RenderTopbar();
    });
    dom.paneTopbar.querySelector('#btn-toggle-cur').addEventListener('click', () =>
    {
        bankState.displayCurrency = bankState.displayCurrency === 'PX' ? 'USD' : 'PX';
        RenderPane();
        RenderTopbar();
    });
}

function RenderPane()
{
    const active = GetActiveCard();
    const { totalPieces, totalVaultPx } = ComputeVaultStats();
    const netWorthPx = ComputeNetWorthPx();

    if (bankState.route === 'home')
    {
        const bal = FormatDisplayParts(netWorthPx);
        dom.paneScroll.innerHTML = `
            <div class="balance-card">
                <div class="bal-top-row">
                    <span class="bal-caption">Current Balance (${bankState.displayCurrency})</span>
                    <span class="bal-zero-pill">0% INTEREST</span>
                </div>
                <div class="bal-figure">${bal.whole}<span class="bal-dec">${bal.dec}</span></div>
                <div class="circle-actions-row">
                    <div class="kissing-circles">
                        <button class="circle-btn is-sand" id="home-deposit" title="Deposit">${ICONS.down}</button>
                        <button class="circle-btn is-chalk" id="home-send" title="Send">${ICONS.up}</button>
                        <button class="circle-btn is-coal" id="home-mint" title="Mint">${ICONS.plus}</button>
                    </div>
                    <div class="circle-hint-stack">
                        <strong>${active ? `${active.name} Active` : 'Standard Account'}</strong>
                        <span>Deposit · Send · Mint</span>
                    </div>
                </div>
            </div>

            <div class="section-head">
                <span class="section-title">Treasury flow</span>
                <span class="section-sub">Liquid &amp; 3D physical</span>
            </div>

            <div class="flow-pair">
                <div class="hatch-shell">
                    <button class="flow-tile" id="home-flow-liq">
                        <span class="flow-lbl">Liquid</span>
                        <div>
                            <div class="flow-val">${FormatCompact(bankState.liquidPx)}</div>
                            <div class="flow-note">Instant spend</div>
                        </div>
                    </button>
                </div>
                <div class="hatch-shell is-tall">
                    <button class="flow-tile" id="home-flow-vlt">
                        <span class="flow-lbl">Vaulted</span>
                        <div>
                            <div class="flow-val">${FormatCompact(totalVaultPx)}</div>
                            <div class="flow-note">${totalPieces} physical pieces</div>
                        </div>
                    </button>
                </div>
            </div>

            <div class="section-head">
                <span class="section-title">Recent Receipts</span>
                <button class="section-link" id="home-all-rcpts">See all (${bankState.receipts.length})</button>
            </div>

            <div style="display:flex;flex-direction:column;gap:7px;">
                ${bankState.receipts.slice(0, 4).map((r) => `
                    <button class="list-row" data-open-rcpt="${r.id}">
                        <div class="list-row-left">
                            <div class="list-ico">${r.toCode}</div>
                            <div style="min-width:0;">
                                <div class="list-title">${r.fromCode} → ${r.toCode} · ${r.col2Val}</div>
                                <div class="list-sub">${r.id} · ${r.date} ${r.time}</div>
                            </div>
                        </div>
                        <span class="list-val">${r.row2Col2Val}</span>
                    </button>
                `).join('')}
            </div>
        `;

        dom.paneScroll.querySelector('#home-deposit').addEventListener('click', () => Navigate('deposit'));
        dom.paneScroll.querySelector('#home-send').addEventListener('click', () => Navigate('send'));
        dom.paneScroll.querySelector('#home-mint').addEventListener('click', () => Navigate('mint'));
        dom.paneScroll.querySelector('#home-flow-liq').addEventListener('click', () => Navigate('deposit'));
        dom.paneScroll.querySelector('#home-flow-vlt').addEventListener('click', () => Navigate('vault'));
        dom.paneScroll.querySelector('#home-all-rcpts').addEventListener('click', () => Navigate('receipts'));
        dom.paneScroll.querySelectorAll('[data-open-rcpt]').forEach((b) =>
        {
            b.addEventListener('click', () =>
            {
                bankState.activeReceiptId = b.dataset.openRcpt;
                bankState.receiptTab = 'latest';
                bankState.receiptModalOpen = true;
                RenderReceiptModal();
            });
        });
        return;
    }

    if (bankState.route === 'deposit')
    {
        const bonusPct = GetEffectiveBonusPct(active);
        const pack = TOP_UP_PACKS.find((p) => p.id === bankState.selectedTopUpPackId) || TOP_UP_PACKS[1];
        const total = pack.px + Math.round(pack.px * ((pack.packBonusPct + bonusPct) / 100));
        dom.paneScroll.innerHTML = `
            <div class="app-card">
                <div class="section-head">
                    <span class="section-title">Select Top-Up Pack</span>
                    <span class="badge-pill">+${pack.packBonusPct + bonusPct}% BOOST</span>
                </div>
                <div class="pack-grid">
                    ${TOP_UP_PACKS.map((p) => `
                        <button class="pack-tile ${p.id === pack.id ? 'is-selected' : ''}" data-pack="${p.id}">
                            <strong>${p.label}</strong><span>${FormatUsd(p.usd)}</span>
                        </button>
                    `).join('')}
                </div>
                <div class="kv-row"><span>Current Liquid</span><strong>${bankState.liquidPx.toLocaleString()} PX</strong></div>
                <div class="kv-row is-accent"><span>Instant Credit</span><strong>+${total.toLocaleString()} PX</strong></div>
                <div class="btn-row">
                    <button class="btn-sand" id="do-deposit">Deposit ${FormatUsd(pack.usd)}</button>
                    <button class="btn-electric" id="go-send">Send PX</button>
                </div>
            </div>
        `;
        dom.paneScroll.querySelectorAll('[data-pack]').forEach((b) =>
        {
            b.addEventListener('click', () => { bankState.selectedTopUpPackId = b.dataset.pack; RenderPane(); });
        });
        dom.paneScroll.querySelector('#go-send').addEventListener('click', () => Navigate('send'));
        dom.paneScroll.querySelector('#do-deposit').addEventListener('click', () =>
        {
            bankState.liquidPx += total;
            pedestal.TriggerCelebrationBurst();
            RecordAndOpenReceipt({
                heading: 'Top-Up Purchase Receipt',
                fromCode: 'USD',
                fromLabel: `Paid ${FormatUsd(pack.usd)}`,
                toCode: 'LIQ',
                toLabel: 'Liquid Account',
                col2Label: 'Pack',
                col2Val: pack.label,
                col3Label: 'Bonus',
                col3Val: `+${pack.packBonusPct + bonusPct}%`,
                row2Col2Label: 'Credited',
                row2Col2Val: `+${total.toLocaleString()} PX`,
                row2Col3Label: 'Interest',
                row2Col3Val: '0% Free',
                summary: `Topped up +${total.toLocaleString()} PX (${FormatUsd(pack.usd)})`
            });
        });
        return;
    }

    if (bankState.route === 'send')
    {
        const zeroFee = active && (active.id === 'metal-titanium' || active.id === 'gem-jade' || active.id === 'metal-carbon');
        const feePx = zeroFee ? 0 : Math.round(bankState.transferAmountPx * 0.02);
        dom.paneScroll.innerHTML = `
            <div class="app-card">
                <div class="section-head">
                    <span class="section-title">Recipient</span>
                    <span class="section-sub">${zeroFee ? '0% Fee Waived' : '2% Transfer Fee'}</span>
                </div>
                <div class="contact-grid">
                    ${BANK_CONTACTS.map((c) => `
                        <button class="contact-pill ${bankState.selectedContactId === c.id ? 'is-selected' : ''}" data-contact="${c.id}">
                            <span class="contact-av" style="background:${c.hue}">${c.initials}</span>
                            <span class="contact-nm">${c.name}</span>
                        </button>
                    `).join('')}
                </div>
                <input class="field-input" id="send-inp" type="number" min="50" step="50" value="${bankState.transferAmountPx}" />
                <div class="kv-row"><span>Available Liquid</span><strong>${bankState.liquidPx.toLocaleString()} PX</strong></div>
                <div class="kv-row"><span>Commission</span><strong>${zeroFee ? '0 PX' : `${feePx} PX`}</strong></div>
                <button class="btn-electric" id="do-send">Send ${bankState.transferAmountPx.toLocaleString()} PX</button>
            </div>
        `;
        dom.paneScroll.querySelectorAll('[data-contact]').forEach((b) =>
        {
            b.addEventListener('click', () => { bankState.selectedContactId = b.dataset.contact; RenderPane(); });
        });
        const inp = dom.paneScroll.querySelector('#send-inp');
        const btn = dom.paneScroll.querySelector('#do-send');
        inp.addEventListener('input', () =>
        {
            bankState.transferAmountPx = Math.max(50, Number(inp.value) || 50);
            btn.textContent = `Send ${bankState.transferAmountPx.toLocaleString()} PX`;
        });
        btn.addEventListener('click', () =>
        {
            const totalDebit = bankState.transferAmountPx + feePx;
            if (bankState.liquidPx < totalDebit) { ShowToast(`Need ${totalDebit.toLocaleString()} PX liquid.`); return; }
            const c = BANK_CONTACTS.find((x) => x.id === bankState.selectedContactId) || BANK_CONTACTS[0];
            bankState.liquidPx -= totalDebit;
            RecordAndOpenReceipt({
                heading: 'Transfer Receipt',
                fromCode: 'LIQ',
                fromLabel: bankState.cardholderName,
                toCode: c.name.slice(0, 3).toUpperCase(),
                toLabel: `${c.name} (${c.handle})`,
                col2Label: 'Fee',
                col2Val: zeroFee ? '0 PX' : `${feePx} PX`,
                col3Label: 'Status',
                col3Val: 'Settled',
                row2Col2Label: 'Sent',
                row2Col2Val: `-${totalDebit.toLocaleString()} PX`,
                row2Col3Label: 'Remaining',
                row2Col3Val: `${bankState.liquidPx.toLocaleString()} PX`,
                summary: `Sent ${bankState.transferAmountPx.toLocaleString()} PX to ${c.name}`
            });
        });
        return;
    }

    if (bankState.route === 'cards')
    {
        const card = FindEntryById(bankState.selectedCardId);
        const isOneTime = Boolean(card.isOneTime);
        const isOwned = bankState.ownedCardIds.includes(card.id);
        const isActive = bankState.activeCardId === card.id;
        const currentSub = bankState.subscribedCardId ? FindEntryById(bankState.subscribedCardId) : null;
        const isSwitch = !isOneTime && !isOwned && Boolean(currentSub) && currentSub.id !== card.id;
        const isUp = isSwitch && card.monthlyUsd >= currentSub.monthlyUsd;
        const isAnnual = bankState.billingCadence === 'annual';
        const rate = isOneTime ? card.oneTimeUsd : (isAnnual ? card.monthlyUsd * 0.80 : card.monthlyUsd);
        const feeNow = isOwned ? 0 : (isOneTime ? card.oneTimeUsd : (isAnnual ? rate * 12 : rate));

        let btnTxt = `Issue · ${FormatUsd(feeNow)}`;
        if (isOwned) btnTxt = isActive ? 'Equipped Active' : `Equip ${card.name}`;
        else if (isOneTime) btnTxt = `Buy Once · ${FormatUsd(feeNow)}`;
        else if (isSwitch) btnTxt = isUp ? `Upgrade · ${FormatUsd(feeNow)}` : `Downgrade · ${FormatUsd(feeNow)}`;

        dom.paneScroll.innerHTML = `
            <div class="app-card">
                <div class="section-head">
                    <span class="section-title">${card.name} · ${card.edition}</span>
                    ${isOneTime
                        ? '<span class="badge-pill">ONE-TIME</span>'
                        : `<div class="seg-switch">
                            <button class="seg-opt ${!isAnnual ? 'is-active' : ''}" data-cad="monthly">Mo</button>
                            <button class="seg-opt ${isAnnual ? 'is-active' : ''}" data-cad="annual">-20%</button>
                        </div>`}
                </div>
                <div class="kv-row is-accent">
                    <span>${isOneTime ? 'Normal Card · Single Fee' : `${isAnnual ? 'Annual' : 'Monthly'} Plan (0% Interest)`}</span>
                    <strong>${FormatUsd(rate)}${isOneTime ? ' once' : '/mo'}</strong>
                </div>
                ${isSwitch ? `<div class="section-sub">Replaces ${currentSub.name} · Keeps 100% of your ${netWorthPx.toLocaleString()} PX balance.</div>` : ''}
                <input class="field-input" id="holder-inp" type="text" maxlength="22" value="${bankState.cardholderName}" placeholder="ENGRAVED CARDHOLDER NAME" />
                <div class="btn-row">
                    <button class="btn-sand" id="do-issue">${btnTxt}</button>
                    <button class="btn-subtle" id="go-dep">Top Up PX</button>
                </div>
                ${(isOwned && !isOneTime && bankState.subscribedCardId === card.id) ? `
                    <button class="btn-danger" id="do-cancel">Cancel ${card.name} Plan (Keep Balance)</button>
                ` : ''}
            </div>

            <div class="app-card">
                <div class="section-head">
                    <span class="section-title">Unique ${card.name} Perks</span>
                    <span class="section-sub">${card.perks.length} Privileges</span>
                </div>
                <div>
                    ${card.perks.map((pk) => `
                        <div class="perk-row">
                            <div><div class="perk-t">${pk.title}</div><div class="perk-d">${pk.detail}</div></div>
                            <span class="perk-v">${pk.value}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        dom.paneScroll.querySelectorAll('[data-cad]').forEach((b) =>
        {
            b.addEventListener('click', () => { bankState.billingCadence = b.dataset.cad; RenderPane(); });
        });
        dom.paneScroll.querySelector('#holder-inp').addEventListener('input', (e) =>
        {
            bankState.cardholderName = e.target.value.toUpperCase() || 'FRONTIER MEMBER';
            pedestal.UpdateCardholderName(bankState.cardholderName);
        });
        dom.paneScroll.querySelector('#go-dep').addEventListener('click', () => Navigate('deposit'));
        const cancelBtn = dom.paneScroll.querySelector('#do-cancel');
        if (cancelBtn) cancelBtn.addEventListener('click', () => CancelActiveSubscription(false));

        dom.paneScroll.querySelector('#do-issue').addEventListener('click', () =>
        {
            if (isOwned)
            {
                bankState.activeCardId = card.id;
                pedestal.TriggerCelebrationBurst();
                RenderAll();
                ShowToast(`${card.name} equipped as active bank card.`);
                return;
            }
            let prev = null;
            if (!isOneTime && bankState.subscribedCardId && bankState.subscribedCardId !== card.id)
            {
                prev = CancelActiveSubscription(true);
            }
            if (!bankState.ownedCardIds.includes(card.id)) bankState.ownedCardIds.push(card.id);
            if (!isOneTime) bankState.subscribedCardId = card.id;
            bankState.activeCardId = card.id;
            if (!isOneTime) bankState.liquidPx += card.monthlyPxDrip;
            if (card.id === 'gem-jade') bankState.vaultInventory['coin-jade-disc'] = (bankState.vaultInventory['coin-jade-disc'] || 0) + 1;

            pedestal.TriggerCelebrationBurst();
            RecordAndOpenReceipt({
                heading: isOneTime ? 'Card Purchase Receipt' : (prev ? 'Plan Switch Receipt' : 'Card Issuance Receipt'),
                fromCode: prev ? prev.name.slice(0, 3).toUpperCase() : 'BNK',
                fromLabel: prev ? `Cancelled ${prev.name}` : 'PixelCoin Bank',
                toCode: card.name.slice(0, 3).toUpperCase(),
                toLabel: `${card.name} · ${card.edition}`,
                col2Label: 'Billing',
                col2Val: isOneTime ? 'One-Time' : (isAnnual ? 'Annual' : 'Monthly'),
                col3Label: 'Paid',
                col3Val: FormatUsd(feeNow),
                row2Col2Label: isOneTime ? 'Status' : 'Day-1 Drip',
                row2Col2Val: isOneTime ? 'Permanent' : `+${card.monthlyPxDrip.toLocaleString()} PX`,
                row2Col3Label: 'Balance',
                row2Col3Val: '100% Kept',
                summary: `Issued ${card.name} Card (${FormatUsd(feeNow)})`
            });
        });
        return;
    }

    if (bankState.route === 'mint')
    {
        const piece = FindEntryById(bankState.selectedCurrencyId);
        const ownedQty = bankState.vaultInventory[piece.id] || 0;
        const qty = bankState.mintQuantity;
        const totalPx = piece.pxValue * qty;
        const totalUsd = piece.usdPrice * qty;
        const canLiq = bankState.liquidPx >= totalPx;

        dom.paneScroll.innerHTML = `
            <div class="app-card">
                <div class="section-head">
                    <span class="section-title">${piece.name}</span>
                    <span class="badge-pill">${ownedQty} IN VAULT</span>
                </div>
                <div class="kv-row"><span>Unit Value</span><strong>${piece.pxValue.toLocaleString()} PX (${FormatUsd(piece.usdPrice)})</strong></div>
                <div class="section-sub">${piece.description}</div>
                <div class="qty-bar">
                    <button class="qty-btn" id="q-dec">−</button>
                    <span class="qty-val">${qty} × ${piece.shortName}</span>
                    <button class="qty-btn" id="q-inc">+</button>
                </div>
                <div class="kv-row"><span>Available Liquid</span><strong>${bankState.liquidPx.toLocaleString()} PX</strong></div>
                <div class="kv-row is-accent"><span>Minted Vault Value</span><strong>+${totalPx.toLocaleString()} PX</strong></div>
                <div class="btn-row">
                    <button class="btn-sand" id="do-mint-usd">Buy · ${FormatUsd(totalUsd)}</button>
                    <button class="btn-subtle" id="do-mint-px">${canLiq ? `Spend ${totalPx.toLocaleString()} PX` : 'Top Up PX'}</button>
                </div>
            </div>
            <button class="btn-subtle" id="go-vault-from-mint">View Stacked Pieces in 3D Vault →</button>
        `;

        dom.paneScroll.querySelector('#q-dec').addEventListener('click', () => { bankState.mintQuantity = Math.max(1, bankState.mintQuantity - 1); RenderPane(); });
        dom.paneScroll.querySelector('#q-inc').addEventListener('click', () => { bankState.mintQuantity = Math.min(10, bankState.mintQuantity + 1); RenderPane(); });
        dom.paneScroll.querySelector('#go-vault-from-mint').addEventListener('click', () => Navigate('vault'));
        dom.paneScroll.querySelector('#do-mint-usd').addEventListener('click', () =>
        {
            bankState.vaultInventory[piece.id] = (bankState.vaultInventory[piece.id] || 0) + qty;
            pedestal.TriggerCelebrationBurst();
            RecordAndOpenReceipt({
                heading: 'Mint Purchase Receipt',
                fromCode: 'USD',
                fromLabel: `Paid ${FormatUsd(totalUsd)}`,
                toCode: 'VLT',
                toLabel: '3D Personal Vault',
                col2Label: 'Item',
                col2Val: `${qty}× ${piece.shortName}`,
                col3Label: 'Assay',
                col3Val: piece.category === 'bars' ? '999.9 Au' : (piece.category === 'hex-chips' ? 'Gemstone' : 'Bullion'),
                row2Col2Label: 'Vaulted',
                row2Col2Val: `+${totalPx.toLocaleString()} PX`,
                row2Col3Label: 'Interest',
                row2Col3Val: '0% Free',
                summary: `Minted ${qty}× ${piece.name} into 3D Vault for ${FormatUsd(totalUsd)}`
            });
        });
        dom.paneScroll.querySelector('#do-mint-px').addEventListener('click', () =>
        {
            if (!canLiq) { Navigate('deposit'); ShowToast('Top up liquid PX first.'); return; }
            bankState.liquidPx -= totalPx;
            bankState.vaultInventory[piece.id] = (bankState.vaultInventory[piece.id] || 0) + qty;
            pedestal.TriggerCelebrationBurst();
            RecordAndOpenReceipt({
                heading: 'Vault Conversion Receipt',
                fromCode: 'LIQ',
                fromLabel: 'Liquid Balance',
                toCode: 'VLT',
                toLabel: '3D Personal Vault',
                col2Label: 'Minted',
                col2Val: `${qty}× ${piece.shortName}`,
                col3Label: 'Fee',
                col3Val: '0 PX',
                row2Col2Label: 'Converted',
                row2Col2Val: `${totalPx.toLocaleString()} PX`,
                row2Col3Label: 'Liquid Left',
                row2Col3Val: `${bankState.liquidPx.toLocaleString()} PX`,
                summary: `Converted ${totalPx.toLocaleString()} PX into ${qty}× ${piece.name}`
            });
        });
        return;
    }

    if (bankState.route === 'vault')
    {
        const ownedRows = CURRENCY_CATALOGUE.filter((p) => (bankState.vaultInventory[p.id] || 0) > 0);
        const currentSub = bankState.subscribedCardId ? FindEntryById(bankState.subscribedCardId) : null;
        dom.paneScroll.innerHTML = `
            <div class="app-card">
                <div class="section-head">
                    <span class="section-title">Physical 3D Treasury</span>
                    <span class="badge-pill">${totalPieces} PIECES</span>
                </div>
                <div class="kv-row is-accent"><span>Total Vault Value</span><strong>${FormatCompact(totalVaultPx)}</strong></div>
                <div class="btn-row">
                    <button class="btn-sand" id="v-go-mint">Mint More</button>
                    <button class="btn-subtle" id="v-go-cards">Manage Cards</button>
                </div>
                ${currentSub ? `<button class="btn-danger" id="v-cancel">Cancel ${currentSub.name} Plan (Keep Balance)</button>` : ''}
            </div>

            <div class="section-head">
                <span class="section-title">Stacked Inventory</span>
                <span class="section-sub">Tap to inspect 3D</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:7px;">
                ${ownedRows.map((p) =>
                {
                    const q = bankState.vaultInventory[p.id];
                    const swCls = p.category === 'bars' ? 'is-bar' : (p.category === 'hex-chips' ? 'is-hex' : 'is-round');
                    return `
                        <button class="list-row" data-inspect="${p.id}">
                            <div class="list-row-left">
                                <div class="strip-swatch ${swCls}" style="background:${p.swatchCss}"></div>
                                <div style="min-width:0;">
                                    <div class="list-title">${p.name}</div>
                                    <div class="list-sub">${q} × ${p.pxValue.toLocaleString()} PX</div>
                                </div>
                            </div>
                            <span class="list-val">${(q * p.pxValue).toLocaleString()} PX</span>
                        </button>
                    `;
                }).join('')}
            </div>
        `;
        dom.paneScroll.querySelector('#v-go-mint').addEventListener('click', () => Navigate('mint'));
        dom.paneScroll.querySelector('#v-go-cards').addEventListener('click', () => Navigate('cards'));
        const vCancel = dom.paneScroll.querySelector('#v-cancel');
        if (vCancel) vCancel.addEventListener('click', () => CancelActiveSubscription(false));
        dom.paneScroll.querySelectorAll('[data-inspect]').forEach((b) =>
        {
            b.addEventListener('click', () => { bankState.selectedCurrencyId = b.dataset.inspect; Navigate('mint'); });
        });
        return;
    }

    if (bankState.route === 'receipts')
    {
        const rcpt = bankState.receipts.find((r) => r.id === bankState.activeReceiptId) || bankState.receipts[0];
        dom.paneScroll.innerHTML = `
            <div class="section-head">
                <span class="section-title">${rcpt.heading}</span>
                <span class="badge-pill">${rcpt.id}</span>
            </div>
            ${BuildTicketCardHtml(rcpt)}
            <div class="receipt-actions">
                <button class="rcpt-btn-blue" id="inline-dl">${ICONS.download}<span>Download</span></button>
                <button class="rcpt-btn-outline" id="inline-sh">${ICONS.share}<span>Share</span></button>
            </div>
            <div class="section-head" style="margin-top:4px;">
                <span class="section-title">All Past Receipts</span>
                <span class="section-sub">${bankState.receipts.length} Total</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:7px;">
                ${bankState.receipts.map((item) => `
                    <button class="list-row" data-pick-rcpt="${item.id}" style="${item.id === rcpt.id ? 'border-color:var(--sand);' : ''}">
                        <div class="list-row-left">
                            <div class="list-ico">${item.toCode}</div>
                            <div style="min-width:0;">
                                <div class="list-title">${item.fromCode} → ${item.toCode} · ${item.col2Val}</div>
                                <div class="list-sub">${item.id} · ${item.date} ${item.time}</div>
                            </div>
                        </div>
                        <span class="list-val">${item.row2Col2Val}</span>
                    </button>
                `).join('')}
            </div>
        `;
        dom.paneScroll.querySelector('#inline-dl').addEventListener('click', () => DownloadReceiptPng(rcpt));
        dom.paneScroll.querySelector('#inline-sh').addEventListener('click', () => ShareReceipt(rcpt));
        dom.paneScroll.querySelectorAll('[data-pick-rcpt]').forEach((b) =>
        {
            b.addEventListener('click', () => { bankState.activeReceiptId = b.dataset.pickRcpt; RenderPane(); });
        });
    }
}

// =========================================================================================================================================
// 3D STAGE & DOCKED ASSET STRIP
// =========================================================================================================================================
function RenderViewportSliders(entry)
{
    dom.vpSliders.innerHTML = '';
    if (!entry || entry.kind !== 'card') return;

    if (entry.shaderFamily === 'amber')
    {
        dom.vpSliders.innerHTML = `
            <div class="slider-chip">
                <div class="slider-chip-head"><span>Flame</span><span id="v-fl">${Math.round(bankState.flameIntensity * 100)}%</span></div>
                <input id="sl-fl" type="range" min="0.45" max="1.65" step="0.02" value="${bankState.flameIntensity}" />
            </div>
        `;
        const inp = dom.vpSliders.querySelector('#sl-fl');
        inp.addEventListener('input', () =>
        {
            bankState.flameIntensity = Number(inp.value);
            dom.vpSliders.querySelector('#v-fl').textContent = `${Math.round(bankState.flameIntensity * 100)}%`;
            pedestal.SetFlameIntensity(bankState.flameIntensity);
        });
    }
    else if (entry.id === 'gem-emerald')
    {
        dom.vpSliders.innerHTML = `
            <div class="slider-chip">
                <div class="slider-chip-head"><span>Crystal Depth</span><span id="v-dp">${Math.round(bankState.spendDepth * 100)}%</span></div>
                <input id="sl-dp" type="range" min="0" max="1" step="0.02" value="${bankState.spendDepth}" />
            </div>
            <div class="slider-chip">
                <div class="slider-chip-head"><span>Internal Fire</span><span id="v-fr">${Math.round(bankState.usageFrequency * 100)}%</span></div>
                <input id="sl-fr" type="range" min="0" max="1" step="0.02" value="${bankState.usageFrequency}" />
            </div>
        `;
        const sd = dom.vpSliders.querySelector('#sl-dp');
        const sf = dom.vpSliders.querySelector('#sl-fr');
        const upd = () =>
        {
            bankState.spendDepth = Number(sd.value);
            bankState.usageFrequency = Number(sf.value);
            dom.vpSliders.querySelector('#v-dp').textContent = `${Math.round(bankState.spendDepth * 100)}%`;
            dom.vpSliders.querySelector('#v-fr').textContent = `${Math.round(bankState.usageFrequency * 100)}%`;
            pedestal.SetEmeraldReactivity(bankState.spendDepth, bankState.usageFrequency);
        };
        sd.addEventListener('input', upd);
        sf.addEventListener('input', upd);
    }
}

function RenderDockedStrip()
{
    const isMint = bankState.route === 'mint';
    const filters = isMint
        ? [
            { id: 'all', label: 'All Treasury' },
            { id: 'hex-chips', label: 'Gem Hex Chips' },
            { id: 'coins', label: 'Coins' },
            { id: 'bars', label: 'Gold Bars' }
        ]
        : [
            { id: 'all', label: 'All 9 Cards' },
            { id: 'amber', label: 'Amber' },
            { id: 'metals', label: 'Elements' },
            { id: 'gemstones', label: 'Gemstones' }
        ];

    const activeF = isMint ? bankState.mintFilter : bankState.cardFilter;
    dom.vpFilters.innerHTML = filters.map((f) => `
        <button class="filter-pill ${activeF === f.id ? 'is-active' : ''}" data-vf="${f.id}">${f.label}</button>
    `).join('');
    dom.vpFilters.querySelectorAll('[data-vf]').forEach((b) =>
    {
        b.addEventListener('click', () =>
        {
            if (isMint) bankState.mintFilter = b.dataset.vf;
            else bankState.cardFilter = b.dataset.vf;
            RenderDockedStrip();
        });
    });

    const list = isMint ? CURRENCY_CATALOGUE : CARD_CATALOGUE;
    const activeId = isMint ? bankState.selectedCurrencyId : bankState.selectedCardId;
    dom.vpStrip.innerHTML = '';

    list.filter((it) => activeF === 'all' || it.category === activeF).forEach((item) =>
    {
        const btn = document.createElement('button');
        btn.className = `strip-card ${item.id === activeId ? 'is-selected' : ''}`;
        const swCls = item.kind === 'currency'
            ? (item.category === 'bars' ? 'is-bar' : (item.category === 'hex-chips' ? 'is-hex' : 'is-round'))
            : '';
        const sym = item.atomicSymbol || (item.kind === 'currency' ? '' : item.name.slice(0, 2).toUpperCase());
        const sub = item.kind === 'currency'
            ? `${item.pxValue.toLocaleString()} PX`
            : (item.isOneTime ? `$${item.oneTimeUsd.toFixed(0)} Once` : `$${item.monthlyUsd.toFixed(0)}/mo`);

        btn.innerHTML = `
            <div class="strip-swatch ${swCls}" style="background:${item.swatchCss}">${sym}</div>
            <div>
                <span class="strip-name">${item.shortName || item.name}</span>
                <span class="strip-sub">${sub}</span>
            </div>
        `;
        btn.addEventListener('click', () =>
        {
            if (isMint) bankState.selectedCurrencyId = item.id;
            else
            {
                bankState.selectedCardId = item.id;
                if (bankState.route === 'vault') bankState.route = 'cards';
            }
            RenderAll();
        });
        dom.vpStrip.appendChild(btn);
    });
}

function Sync3DStage()
{
    RenderDockedStrip();
    if (bankState.route === 'vault')
    {
        const { totalPieces, totalVaultPx } = ComputeVaultStats();
        dom.vpEyebrow.textContent = '3D PERSONAL VAULT · LIVE HOLDINGS';
        dom.vpTitle.textContent = `${totalPieces} Physical Pieces · ${totalVaultPx.toLocaleString()} PX`;
        dom.btnFlip.disabled = true;
        dom.btnPortrait.disabled = true;
        pedestal.DisplayPersonalVault(bankState.vaultInventory, bankState.ownedCardIds);
        RenderViewportSliders(null);
        return;
    }

    const entry = bankState.route === 'mint'
        ? FindEntryById(bankState.selectedCurrencyId)
        : FindEntryById(bankState.selectedCardId);

    dom.btnFlip.disabled = false;
    dom.btnPortrait.disabled = entry.kind !== 'card';
    dom.vpEyebrow.textContent = entry.kind === 'card' ? entry.familyLabel : `${entry.pxValue.toLocaleString()} PX · MINTED TREASURY`;
    dom.vpTitle.textContent = entry.kind === 'card' ? `${entry.name} · ${entry.edition}` : entry.name;
    pedestal.DisplayEntry(entry);
    RenderViewportSliders(entry);
}

// =========================================================================================================================================
// POPUP RECEIPT MODAL (TRIGGERS ON EVERY PURCHASE / SPEND / MINT / CARD ACTION)
// =========================================================================================================================================
function RenderReceiptModal()
{
    if (!bankState.receiptModalOpen)
    {
        dom.receiptModal.classList.add('is-hidden');
        return;
    }

    dom.receiptModal.classList.remove('is-hidden');
    const rcpt = bankState.receipts.find((r) => r.id === bankState.activeReceiptId) || bankState.receipts[0];
    const isLatest = bankState.receiptTab === 'latest';

    dom.receiptModal.innerHTML = `
        <div class="receipt-sheet">
            <div class="receipt-tabs">
                <div class="receipt-tab-group">
                    <button class="rcpt-tab ${isLatest ? 'is-active' : ''}" data-rtab="latest">Current Receipt</button>
                    <button class="rcpt-tab ${!isLatest ? 'is-active' : ''}" data-rtab="history">History (${bankState.receipts.length})</button>
                </div>
                <button class="rcpt-close" id="rcpt-close" aria-label="Close">×</button>
            </div>
            ${isLatest ? `
                <div class="rcpt-heading">${rcpt.heading}</div>
                ${BuildTicketCardHtml(rcpt)}
                <div class="receipt-actions">
                    <button class="rcpt-btn-blue" id="m-dl">${ICONS.download}<span>Download</span></button>
                    <button class="rcpt-btn-outline" id="m-sh">${ICONS.share}<span>Share</span></button>
                </div>
            ` : `
                <div class="rcpt-heading">Past Purchase Receipts</div>
                <div style="display:flex;flex-direction:column;gap:7px;">
                    ${bankState.receipts.map((item) => `
                        <button class="list-row" data-m-pick="${item.id}">
                            <div class="list-row-left">
                                <div class="list-ico">${item.toCode}</div>
                                <div style="min-width:0;">
                                    <div class="list-title">${item.fromCode} → ${item.toCode} · ${item.col2Val}</div>
                                    <div class="list-sub">${item.id} · ${item.date} ${item.time}</div>
                                </div>
                            </div>
                            <span class="list-val">${item.row2Col2Val}</span>
                        </button>
                    `).join('')}
                </div>
            `}
        </div>
    `;

    dom.receiptModal.querySelector('#rcpt-close').addEventListener('click', () =>
    {
        bankState.receiptModalOpen = false;
        dom.receiptModal.classList.add('is-hidden');
    });
    dom.receiptModal.querySelectorAll('[data-rtab]').forEach((b) =>
    {
        b.addEventListener('click', () => { bankState.receiptTab = b.dataset.rtab; RenderReceiptModal(); });
    });
    const dl = dom.receiptModal.querySelector('#m-dl');
    if (dl) dl.addEventListener('click', () => DownloadReceiptPng(rcpt));
    const sh = dom.receiptModal.querySelector('#m-sh');
    if (sh) sh.addEventListener('click', () => ShareReceipt(rcpt));
    dom.receiptModal.querySelectorAll('[data-m-pick]').forEach((b) =>
    {
        b.addEventListener('click', () =>
        {
            bankState.activeReceiptId = b.dataset.mPick;
            bankState.receiptTab = 'latest';
            RenderReceiptModal();
        });
    });
}

// =========================================================================================================================================
// ROUTING & BOOTSTRAP
// =========================================================================================================================================
function Navigate(routeId)
{
    bankState.route = routeId;
    RenderAll();
}

function RenderAll()
{
    RenderRail();
    RenderTopbar();
    RenderPane();
    Sync3DStage();
}

dom.btnFlip.addEventListener('click', () => pedestal.ToggleFlip());
dom.btnPortrait.addEventListener('click', () =>
{
    bankState.isPortrait = !bankState.isPortrait;
    dom.btnPortrait.classList.toggle('is-active', bankState.isPortrait);
    pedestal.SetPortrait(bankState.isPortrait);
});
dom.btnSpin.addEventListener('click', () =>
{
    bankState.autoSpin = !bankState.autoSpin;
    dom.btnSpin.classList.toggle('is-active', bankState.autoSpin);
    pedestal.SetAutoSpin(bankState.autoSpin);
});
dom.receiptModal.addEventListener('click', (ev) =>
{
    if (ev.target === dom.receiptModal)
    {
        bankState.receiptModalOpen = false;
        dom.receiptModal.classList.add('is-hidden');
    }
});

RenderAll();
