/*============================================================================================================================================
                                                                DOM.TS
============================================================================================================================================*/
// 🧰 Minimal DOM helpers — no framework, no virtual DOM, just readable element construction.

type Attrs = Record<string, string | number | boolean | undefined>;

export function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attrs: Attrs = {},
    children: Array<Node | string | null | undefined> = [],
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
        if (value === undefined || value === false) continue;
        if (key === 'class') node.className = String(value);
        else if (key === 'text') node.textContent = String(value);
        else if (key === 'html') node.innerHTML = String(value);
        else if (key.startsWith('on') && typeof value === 'string') node.setAttribute(key, value);
        else if (value === true) node.setAttribute(key, '');
        else node.setAttribute(key, String(value));
    }
    for (const child of children) {
        if (child === null || child === undefined) continue;
        node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
}

export function clear(node: HTMLElement): void {
    while (node.firstChild) node.removeChild(node.firstChild);
}

export function svg(path: string, viewBox = '0 0 24 24'): SVGSVGElement {
    const wrapper = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrapper.setAttribute('viewBox', viewBox);
    wrapper.setAttribute('fill', 'none');
    wrapper.setAttribute('stroke', 'currentColor');
    wrapper.setAttribute('stroke-width', '1.6');
    wrapper.setAttribute('stroke-linecap', 'round');
    wrapper.setAttribute('stroke-linejoin', 'round');
    wrapper.innerHTML = path;
    return wrapper;
}

export const icons = {
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>',
    open: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M6 7v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7"/>',
    cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5"/><path d="M12 12v9"/>',
    wire: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9"/>',
    grid: '<path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
    frame: '<path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    spark: '<path d="M12 3v3M12 18v3M4.2 7.2l2.1 2.1M17.7 14.7l2.1 2.1M3 12h3M18 12h3M4.2 16.8l2.1-2.1M17.7 9.3l2.1-2.1"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
};

export function button(
    label: string,
    options: { icon?: string; variant?: 'primary' | 'ghost' | 'quiet' | 'danger'; onclick?: () => void; title?: string; className?: string } = {},
): HTMLButtonElement {
    const node = el('button', {
        class: `btn ${options.variant ? `btn--${options.variant}` : 'btn--ghost'} ${options.className ?? ''}`.trim(),
        type: 'button',
        title: options.title ?? label,
        'aria-label': options.title ?? label,
    });
    if (options.icon) node.append(svg(icons[options.icon as keyof typeof icons] ?? icons.cube));
    node.append(el('span', { text: label }));
    if (options.onclick) node.addEventListener('click', options.onclick);
    return node;
}

export function iconButton(icon: keyof typeof icons, options: { title: string; active?: boolean; onclick?: () => void }): HTMLButtonElement {
    const node = el('button', {
        class: `icon-btn ${options.active ? 'is-active' : ''}`,
        type: 'button',
        title: options.title,
        'aria-label': options.title,
    }, [svg(icons[icon])]);
    if (options.onclick) node.addEventListener('click', options.onclick);
    return node;
}

let toastTimer = 0;

export function toast(message: string, tone: 'info' | 'success' | 'error' = 'info'): void {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = message;
    node.dataset.tone = tone;
    node.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => node.classList.remove('is-visible'), 3600);
}

export function formatMeters(value: number): string {
    if (!Number.isFinite(value)) return '—';
    return `${(Math.round(value * 1000) / 1000).toFixed(3)}`;
}

export function relativeTime(iso: string): string {
    const delta = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(delta)) return 'just now';
    const minutes = Math.round(delta / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    return `${Math.round(hours / 24)} d ago`;
}
