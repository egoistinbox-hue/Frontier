/*
============================================================================================================================================
🧩 EngravingTextureForge.js — High-DPI Procedural Canvas Engravings for Cards, Coins, Square-Hole Cash, Jade Discs, Hex Chips & Gold Bars
============================================================================================================================================
*/

import * as THREE from 'three';

function DrawRoundedRectPath(ctx, x, y, width, height, radius)
{
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function DrawMetallicChip(ctx, x, y, width, height, tone)
{
    ctx.save();
    DrawRoundedRectPath(ctx, x, y, width, height, 14);

    const grad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (tone === 'warm')
    {
        grad.addColorStop(0.0, '#f3d49b');
        grad.addColorStop(0.45, '#c49652');
        grad.addColorStop(0.7, '#f7dfb1');
        grad.addColorStop(1.0, '#966c32');
    }
    else if (tone === 'gunmetal')
    {
        grad.addColorStop(0.0, '#a4adb8');
        grad.addColorStop(0.45, '#66707c');
        grad.addColorStop(0.7, '#b8c0ca');
        grad.addColorStop(1.0, '#4f5761');
    }
    else if (tone === 'emerald')
    {
        grad.addColorStop(0.0, '#d8f5e5');
        grad.addColorStop(0.45, '#8abca2');
        grad.addColorStop(0.7, '#e2faec');
        grad.addColorStop(1.0, '#629078');
    }
    else if (tone === 'iridescent')
    {
        grad.addColorStop(0.0, '#d9f2ff');
        grad.addColorStop(0.35, '#bfa8f8');
        grad.addColorStop(0.7, '#f5d6b0');
        grad.addColorStop(1.0, '#8ddbd4');
    }
    else
    {
        grad.addColorStop(0.0, '#eef2f7');
        grad.addColorStop(0.45, '#aeb8c6');
        grad.addColorStop(0.7, '#f4f7fb');
        grad.addColorStop(1.0, '#828e9e');
    }

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(18, 22, 28, 0.52)';
    ctx.lineWidth = 2.0;

    const midX = x + width * 0.5;
    const midY = y + height * 0.5;
    const innerW = width * 0.34;
    const innerH = height * 0.42;

    DrawRoundedRectPath(ctx, midX - innerW * 0.5, midY - innerH * 0.5, innerW, innerH, 8);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 6, y + height * 0.33);
    ctx.lineTo(midX - innerW * 0.5, y + height * 0.33);
    ctx.moveTo(x + 6, y + height * 0.67);
    ctx.lineTo(midX - innerW * 0.5, y + height * 0.67);
    ctx.moveTo(midX + innerW * 0.5, y + height * 0.33);
    ctx.lineTo(x + width - 6, y + height * 0.33);
    ctx.moveTo(midX + innerW * 0.5, y + height * 0.67);
    ctx.lineTo(x + width - 6, y + height * 0.67);
    ctx.moveTo(midX, y + 5);
    ctx.lineTo(midX, midY - innerH * 0.5);
    ctx.moveTo(midX, midY + innerH * 0.5);
    ctx.lineTo(midX, y + height - 5);
    ctx.stroke();
    ctx.restore();
}

function DrawContactlessWaves(ctx, x, y, scale, color)
{
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2 * scale;
    ctx.lineCap = 'round';
    for (let i = 1; i <= 4; i++)
    {
        ctx.beginPath();
        ctx.arc(x, y, i * 9.5 * scale, -0.58, 0.58);
        ctx.stroke();
    }
    ctx.restore();
}

function DrawStarPetalMark(ctx, cx, cy, size, color)
{
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    for (let i = 0; i < 4; i++)
    {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(size * 0.24, -size * 0.52, 0, -size);
        ctx.quadraticCurveTo(-size * 0.24, -size * 0.52, 0, -4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

function DrawPixelChevronMark(ctx, cx, cy, size, color)
{
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-size * 0.7, size * 0.45);
    ctx.lineTo(0, -size * 0.55);
    ctx.lineTo(size * 0.7, size * 0.45);
    ctx.lineTo(size * 0.36, size * 0.45);
    ctx.lineTo(0, -size * 0.08);
    ctx.lineTo(-size * 0.36, size * 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, size * 0.14);
    ctx.lineTo(size * 0.22, size * 0.45);
    ctx.lineTo(0, size * 0.76);
    ctx.lineTo(-size * 0.22, size * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function DrawTwinCircleEmblem(ctx, cx, cy, radius, strokeColor, fillMode)
{
    ctx.save();
    if (fillMode === 'filled')
    {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.58, cy, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.beginPath();
        ctx.arc(cx + radius * 0.58, cy, radius, 0, Math.PI * 2);
        ctx.fill();
    }
    else
    {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx - radius * 0.58, cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx + radius * 0.58, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

function GetCardTypographyPalette(entry)
{
    switch (entry.id)
    {
        case 'gem-jade':
            return {
                primary: '#ffe484',
                subtle: '#f2c65a',
                accent: '#ffd866',
                shadow: 'rgba(2, 20, 12, 0.90)',
                shadowBlur: 6,
                tileBg: 'rgba(4, 24, 15, 0.52)'
            };
        case 'metal-tungsten':
            return {
                primary: '#f9db82',
                subtle: '#dcb658',
                accent: '#ffdf85',
                shadow: 'rgba(0, 0, 0, 0.94)',
                shadowBlur: 7,
                tileBg: 'rgba(4, 5, 8, 0.68)'
            };
        case 'metal-carbon':
            return {
                primary: '#f4f8ff',
                subtle: '#c8d4e6',
                accent: '#e2ecff',
                shadow: 'rgba(0, 0, 0, 0.94)',
                shadowBlur: 6,
                tileBg: 'rgba(6, 8, 12, 0.66)'
            };
        case 'gem-black-opal':
            return {
                primary: '#ffffff',
                subtle: '#eef8ff',
                accent: '#ffffff',
                shadow: 'rgba(210, 246, 255, 0.78)',
                shadowBlur: 10,
                tileBg: 'rgba(4, 8, 14, 0.52)'
            };
        case 'gem-emerald':
            return {
                primary: '#f4fff8',
                subtle: '#c8f0da',
                accent: '#e2ffef',
                shadow: 'rgba(1, 20, 10, 0.92)',
                shadowBlur: 7,
                tileBg: 'rgba(1, 24, 14, 0.52)'
            };
        case 'amber-ignition':
            return {
                primary: '#fff7e6',
                subtle: '#ffd58a',
                accent: '#ff8a2a',
                shadow: 'rgba(22, 5, 0, 0.96)',
                shadowBlur: 8,
                tileBg: 'rgba(26, 8, 0, 0.55)'
            };
        case 'metal-cobalt':
            return {
                primary: '#f4f9ff',
                subtle: '#bcdfff',
                accent: '#e0f0ff',
                shadow: 'rgba(2, 8, 28, 0.92)',
                shadowBlur: 6,
                tileBg: 'rgba(4, 14, 38, 0.58)'
            };
        case 'metal-bismuth':
            return {
                primary: '#ffffff',
                subtle: '#eaf3ff',
                accent: '#ffffff',
                shadow: 'rgba(3, 5, 12, 0.98)',
                shadowBlur: 9,
                tileBg: 'rgba(6, 8, 16, 0.66)'
            };
        case 'metal-titanium':
        default:
            return {
                primary: '#ffffff',
                subtle: '#d8e4f5',
                accent: '#eef5ff',
                shadow: 'rgba(4, 9, 18, 0.90)',
                shadowBlur: 6,
                tileBg: 'rgba(8, 12, 20, 0.54)'
            };
    }
}

function ApplyInkShadow(ctx, palette)
{
    ctx.shadowColor = palette.shadow;
    ctx.shadowBlur = palette.shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = palette.shadowBlur >= 9 ? 0 : 2;
}

function ClearInkShadow(ctx)
{
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
}

function DrawPeriodicTile(ctx, x, y, size, entry, inkColor, bgColor)
{
    ctx.save();
    DrawRoundedRectPath(ctx, x, y, size, size * 1.12, 12);
    ctx.fillStyle = bgColor || 'rgba(8, 12, 18, 0.52)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = inkColor;
    ctx.stroke();

    ctx.fillStyle = inkColor;
    ctx.font = '600 18px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(entry.atomicNumber, x + 12, y + 26);

    ctx.font = '700 44px "Space Grotesk", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(entry.atomicSymbol, x + size * 0.5, y + 72);

    ctx.font = '500 13px "JetBrains Mono", "Consolas", monospace';
    ctx.fillText(entry.atomicMass, x + size * 0.5, y + 96);
    ctx.restore();
}

function DrawArcText(ctx, text, cx, cy, radius, startAngle, endAngle, flipBottom, font, color)
{
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const chars = Array.from(text);
    const totalChars = Math.max(chars.length - 1, 1);

    for (let i = 0; i < chars.length; i++)
    {
        const t = chars.length === 1 ? 0.5 : i / totalChars;
        const angle = startAngle + (endAngle - startAngle) * t;
        ctx.save();
        ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
        ctx.rotate(flipBottom ? angle - Math.PI * 0.5 : angle + Math.PI * 0.5);
        ctx.fillText(chars[i], 0, 0);
        ctx.restore();
    }
    ctx.restore();
}

export function BuildCardFrontTexture(entry, cardholderName, isPortrait)
{
    const width = isPortrait ? 646 : 1024;
    const height = isPortrait ? 1024 : 646;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    const holder = (cardholderName || 'SULTAN ALADIN').trim().toUpperCase().slice(0, 22);
    const palette = GetCardTypographyPalette(entry);
    const primaryInk = palette.primary;
    const subtleInk = palette.subtle;

    if (!isPortrait)
    {
        ApplyInkShadow(ctx, palette);

        if (entry.shaderFamily === 'gemstone')
        {
            ctx.save();
            ctx.strokeStyle = primaryInk;
            ctx.lineWidth = 3.8;
            ctx.beginPath();
            ctx.arc(88, 86, 25, -0.35, Math.PI * 1.65);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(78, 86);
            ctx.lineTo(86, 94);
            ctx.lineTo(105, 75);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = primaryInk;
            ctx.font = '600 28px "Space Grotesk", "Inter", system-ui, sans-serif';
            ctx.fillText(entry.name.toUpperCase(), 132, 86);

            ctx.fillStyle = subtleInk;
            ctx.font = '500 15px "JetBrains Mono", "Consolas", monospace';
            ctx.fillText(`${entry.gemFormula} · ${entry.edition}`, 132, 110);
        }
        else if (entry.shaderFamily === 'amber')
        {
            ctx.fillStyle = primaryInk;
            ctx.font = '600 40px "Space Grotesk", "Inter", system-ui, sans-serif';
            ctx.fillText('Amber', 72, 102);

            ctx.fillStyle = subtleInk;
            ctx.font = '600 14px "JetBrains Mono", "Consolas", monospace';
            ctx.fillText('IGNITION · ANIMATED FIRE', 74, 128);
        }
        else
        {
            ctx.fillStyle = primaryInk;
            ctx.font = '600 32px "Space Grotesk", "Inter", system-ui, sans-serif';
            ctx.fillText('PIXELCOIN', 72, 92);

            ctx.fillStyle = subtleInk;
            ctx.font = '500 16px "JetBrains Mono", "Consolas", monospace';
            ctx.fillText(`${entry.name.toUpperCase()} · ${entry.edition}`, 72, 120);
        }

        if (entry.shaderFamily === 'metal')
        {
            ClearInkShadow(ctx);
            DrawPeriodicTile(ctx, width - 156, 56, 94, entry, primaryInk, palette.tileBg);
            ApplyInkShadow(ctx, palette);
        }
        else if (entry.shaderFamily === 'amber')
        {
            DrawPixelChevronMark(ctx, width - 104, 96, 36, palette.accent);
        }
        else
        {
            DrawStarPetalMark(ctx, width - 98, 92, 30, primaryInk);
        }

        ClearInkShadow(ctx);
        DrawMetallicChip(ctx, 74, 248, 114, 86, entry.chipTone);
        ApplyInkShadow(ctx, palette);
        DrawContactlessWaves(ctx, 214, 291, 1.0, primaryInk);

        if (entry.id === 'metal-tungsten' || entry.id === 'metal-carbon')
        {
            ctx.fillStyle = subtleInk;
            ctx.font = '500 15px "JetBrains Mono", "Consolas", monospace';
            ctx.fillText('BANK SERIAL', 74, 396);
            ctx.fillStyle = primaryInk;
            ctx.font = '500 32px "JetBrains Mono", "Consolas", monospace';
            ctx.fillText(entry.codeLine, 74, 434);
        }
        else
        {
            ctx.fillStyle = subtleInk;
            ctx.font = '500 22px "JetBrains Mono", "Consolas", monospace';
            ctx.fillText(`•• ${entry.last4}`, 74, 474);
        }

        ctx.fillStyle = primaryInk;
        ctx.font = '600 23px "Space Grotesk", "Inter", system-ui, sans-serif';
        ctx.fillText(holder, 74, 558);

        ctx.fillStyle = subtleInk;
        ctx.font = '500 17px "JetBrains Mono", "Consolas", monospace';
        ctx.fillText('EXP 12/29', 430, 558);

        ctx.fillStyle = subtleInk;
        ctx.font = '500 14px "JetBrains Mono", "Consolas", monospace';
        ctx.fillText(`+${entry.topUpBonusPct}% PX BONUS · ${entry.cashbackPct}% CASHBACK`, 74, 588);

        DrawTwinCircleEmblem(
            ctx,
            width - 118,
            536,
            34,
            primaryInk,
            entry.shaderFamily === 'gemstone' ? 'stroke' : 'filled'
        );
        ctx.fillStyle = subtleInk;
        ctx.font = '600 13px "Space Grotesk", "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PIXEL BANK', width - 118, 594);
        ctx.textAlign = 'left';
        ClearInkShadow(ctx);
    }
    else
    {
        ApplyInkShadow(ctx, palette);
        DrawPixelChevronMark(ctx, 94, 96, 30, entry.shaderFamily === 'amber' ? palette.accent : primaryInk);
        DrawContactlessWaves(ctx, width - 108, 96, 1.05, primaryInk);
        ClearInkShadow(ctx);
        DrawMetallicChip(ctx, width * 0.5 - 56, 224, 112, 86, entry.chipTone);

        if (entry.shaderFamily === 'metal')
        {
            DrawPeriodicTile(ctx, width * 0.5 - 54, 370, 108, entry, primaryInk, palette.tileBg);
            ApplyInkShadow(ctx, palette);
        }
        else
        {
            ApplyInkShadow(ctx, palette);
            ctx.fillStyle = primaryInk;
            ctx.font = '600 40px "Space Grotesk", "Inter", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(entry.name.toUpperCase(), width * 0.5, 434);
            ctx.fillStyle = subtleInk;
            ctx.font = '500 18px "JetBrains Mono", "Consolas", monospace';
            ctx.fillText(entry.edition, width * 0.5, 468);
            ctx.textAlign = 'left';
        }

        ctx.fillStyle = subtleInk;
        ctx.font = '500 22px "JetBrains Mono", "Consolas", monospace';
        ctx.fillText(`•• ${entry.last4}   12/29`, 66, 744);

        ctx.fillStyle = primaryInk;
        ctx.font = '600 32px "Space Grotesk", "Inter", system-ui, sans-serif';
        ctx.fillText(holder, 66, 804);

        ctx.fillStyle = subtleInk;
        ctx.font = '500 18px "JetBrains Mono", "Consolas", monospace';
        ctx.fillText(
            entry.isOneTime ? 'ONE-TIME · NO MONTHLY FEE' : `+${entry.monthlyPxDrip.toLocaleString()} PX / MO`,
            66,
            848
        );

        ctx.fillStyle = subtleInk;
        ctx.font = '500 17px "Space Grotesk", "Inter", system-ui, sans-serif';
        ctx.fillText(`${entry.name} Private Card`, 66, 946);

        DrawTwinCircleEmblem(ctx, width - 110, 934, 32, primaryInk, 'filled');
        ClearInkShadow(ctx);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
}

export function BuildCardBackTexture(entry, cardholderName, isPortrait)
{
    const width = isPortrait ? 646 : 1024;
    const height = isPortrait ? 1024 : 646;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    const palette = GetCardTypographyPalette(entry);
    const primaryInk = palette.primary;
    const subtleInk = palette.subtle;
    ApplyInkShadow(ctx, palette);

    if (!isPortrait)
    {
        ctx.fillStyle = 'rgba(4, 6, 9, 0.86)';
        ctx.fillRect(0, 62, width, 96);

        DrawRoundedRectPath(ctx, 64, 198, 480, 56, 8);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = subtleInk;
        ctx.font = 'italic 500 22px "Georgia", serif';
        ctx.fillText((cardholderName || 'Sultan Aladin').trim().slice(0, 22), 84, 234);

        const foilGrad = ctx.createLinearGradient(572, 198, 672, 254);
        foilGrad.addColorStop(0.0, 'rgba(90, 240, 200, 0.72)');
        foilGrad.addColorStop(0.5, 'rgba(180, 140, 255, 0.78)');
        foilGrad.addColorStop(1.0, 'rgba(255, 210, 130, 0.72)');
        DrawRoundedRectPath(ctx, 572, 198, 108, 56, 8);
        ctx.fillStyle = foilGrad;
        ctx.fill();

        ctx.fillStyle = 'rgba(10, 14, 22, 0.85)';
        ctx.font = '700 18px "JetBrains Mono", monospace';
        ctx.fillText('PX 999', 592, 233);

        ctx.fillStyle = primaryInk;
        ctx.font = '600 17px "Space Grotesk", "Inter", sans-serif';
        ctx.fillText(`UNIQUE ${entry.name.toUpperCase()} PERKS`, 64, 308);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(64, 322);
        ctx.lineTo(width - 64, 322);
        ctx.stroke();

        entry.perks.slice(0, 5).forEach((perk, idx) =>
        {
            const rowY = 362 + idx * 46;
            ctx.fillStyle = subtleInk;
            ctx.font = '500 18px "Inter", system-ui, sans-serif';
            ctx.fillText(`• ${perk.title}`, 64, rowY);

            ctx.fillStyle = primaryInk;
            ctx.font = '600 18px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(perk.value, width - 64, rowY);
            ctx.textAlign = 'left';
        });

        ctx.fillStyle = subtleInk;
        ctx.font = '500 14px "JetBrains Mono", monospace';
        ctx.fillText(`PIXELCOIN BANK · SERIAL ${entry.codeLine} · CVV 842`, 64, 608);
    }
    else
    {
        ctx.fillStyle = 'rgba(4, 6, 9, 0.86)';
        ctx.fillRect(width - 140, 0, 86, height);

        ctx.fillStyle = primaryInk;
        ctx.font = '600 22px "Space Grotesk", "Inter", sans-serif';
        ctx.fillText(`UNIQUE ${entry.name.toUpperCase()} PERKS`, 52, 110);

        entry.perks.slice(0, 5).forEach((perk, idx) =>
        {
            const rowY = 186 + idx * 108;
            ctx.fillStyle = primaryInk;
            ctx.font = '600 20px "JetBrains Mono", monospace';
            ctx.fillText(perk.value, 52, rowY);

            ctx.fillStyle = subtleInk;
            ctx.font = '500 17px "Inter", system-ui, sans-serif';
            ctx.fillText(perk.title, 52, rowY + 30);
        });

        ctx.fillStyle = subtleInk;
        ctx.font = '500 15px "JetBrains Mono", monospace';
        ctx.fillText(`SERIAL ${entry.codeLine}`, 52, 956);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
}

export function BuildCurrencyTexture(piece, isReverse)
{
    const isTallBar = piece.meshType === 'gold-bar-guilloche' || piece.meshType === 'gold-bar-sovereign';
    const isHexChip = piece.meshType === 'hex-chip';

    const width = isTallBar ? 680 : (isHexChip ? 768 : 1024);
    const height = isTallBar ? 1360 : 1024;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;

    if (piece.meshType === 'round-iridescent')
    {
        const rimInk = 'rgba(26, 22, 18, 0.88)';
        const innerInk = 'rgba(250, 252, 255, 0.95)';

        ctx.strokeStyle = 'rgba(30, 26, 20, 0.42)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 354, 0, Math.PI * 2);
        ctx.stroke();

        DrawArcText(ctx, isReverse ? 'PIXELCOIN BANK' : 'PIXEL COIN', cx, cy, 422, -Math.PI * 0.72, -Math.PI * 0.28, false, '600 50px "Space Grotesk", serif', rimInk);
        DrawArcText(ctx, isReverse ? 'PRISMATIC 2026' : 'FRONTIER MINT', cx, cy, 422, Math.PI * 0.74, Math.PI * 0.26, true, '600 34px "Space Grotesk", sans-serif', rimInk);

        ctx.fillStyle = innerInk;
        ctx.textAlign = 'center';
        ctx.font = 'italic 600 52px "Georgia", serif';
        ctx.fillText(isReverse ? 'Frontier' : 'PixelCoin', cx, cy + 166);
        ctx.font = '700 40px "JetBrains Mono", monospace';
        ctx.fillText(`${piece.pxValue.toLocaleString()} PX`, cx, cy + 224);
    }
    else if (piece.meshType === 'round-bullion')
    {
        const dark = 'rgba(72, 50, 14, 0.78)';
        const light = 'rgba(255, 245, 212, 0.88)';

        ctx.strokeStyle = 'rgba(84, 58, 16, 0.56)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(cx, cy, 344, 0, Math.PI * 2);
        ctx.stroke();

        DrawArcText(ctx, isReverse ? 'PIXELCOIN TREASURY 999.9' : 'PIXEL COIN  FINE MINT  999.9', cx, cy, 416, -Math.PI * 0.92, -Math.PI * 0.08, false, '600 44px "Space Grotesk", sans-serif', light);
        DrawArcText(ctx, '2026', cx, cy, 422, Math.PI * 0.59, Math.PI * 0.41, true, '600 46px "Space Grotesk", sans-serif', light);

        ctx.textAlign = 'center';
        ctx.font = '700 60px "Space Grotesk", sans-serif';
        ctx.fillStyle = dark;
        ctx.fillText('PixelCoin', cx + 2, cy + 92);
        ctx.fillStyle = light;
        ctx.fillText('PixelCoin', cx, cy + 90);

        ctx.font = '600 30px "JetBrains Mono", monospace';
        ctx.fillText(`№ ${piece.serial}`, cx, cy + 144);

        ctx.font = '600 58px "Space Grotesk", sans-serif';
        ctx.fillStyle = dark;
        ctx.fillText(`${piece.pxValue.toLocaleString()} PX`, cx + 2, cy + 224);
        ctx.fillStyle = light;
        ctx.fillText(`${piece.pxValue.toLocaleString()} PX`, cx, cy + 222);
    }
    else if (piece.meshType === 'square-hole')
    {
        // New Ref #3 — Imperial Square-Hole Cash Coin (raised outer & inner square collar + 4 quadrant characters)
        ctx.strokeStyle = 'rgba(60, 42, 10, 0.65)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, 392, 0, Math.PI * 2);
        ctx.stroke();

        // Raised inner square hole bezel shadow + highlight
        ctx.strokeStyle = 'rgba(255, 245, 200, 0.88)';
        ctx.lineWidth = 12;
        ctx.strokeRect(cx - 148, cy - 148, 296, 296);

        ctx.strokeStyle = 'rgba(56, 38, 10, 0.72)';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx - 158, cy - 158, 316, 316);

        if (!isReverse)
        {
            // Four-quadrant embossed dynasty cash glyphs around the square hole
            const glyphs = [
                { ch: '永', x: cx, y: cy - 266 },
                { ch: '通', x: cx + 272, y: cy + 6 },
                { ch: '正', x: cx, y: cy + 278 },
                { ch: '寶', x: cx - 272, y: cy + 6 }
            ];
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '700 132px "Noto Serif SC", "Songti SC", "Georgia", serif';
            glyphs.forEach((g) =>
            {
                ctx.fillStyle = 'rgba(42, 28, 6, 0.76)';
                ctx.fillText(g.ch, g.x + 5, g.y + 5);
                ctx.fillStyle = 'rgba(255, 244, 198, 0.94)';
                ctx.fillText(g.ch, g.x, g.y);
            });

            DrawArcText(ctx, '100 PX · PIXEL DYNASTY', cx, cy, 444, -Math.PI * 0.68, -Math.PI * 0.32, false, '600 28px "JetBrains Mono", monospace', 'rgba(60, 40, 10, 0.85)');
        }
        else
        {
            // Reverse ornate cloud & dragon-scroll engraving around square aperture
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 242, 190, 0.88)';
            ctx.lineWidth = 7;
            for (let i = 0; i < 8; i++)
            {
                const a = (i / 8) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(cx + Math.cos(a) * 268, cy + Math.sin(a) * 268, 42, a - 1.2, a + 1.8);
                ctx.stroke();
            }
            ctx.restore();
            DrawArcText(ctx, 'FRONTIER CASH · 100 PX', cx, cy, 444, -Math.PI * 0.72, -Math.PI * 0.28, false, '600 28px "JetBrains Mono", monospace', 'rgba(60, 40, 10, 0.85)');
        }
    }
    else if (piece.meshType === 'jade-coin')
    {
        // Imperial Jade Disc Coin (250 PX) — Gold inlaid dynasty ring + sacred cloud motif
        const goldInk = 'rgba(255, 232, 152, 0.92)';
        const goldSoft = 'rgba(245, 212, 122, 0.56)';

        ctx.strokeStyle = goldInk;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(cx, cy, 384, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = goldSoft;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 240, 0, Math.PI * 2);
        ctx.stroke();

        // Decorative imperial fret ticks between rings
        for (let i = 0; i < 24; i++)
        {
            const a = (i / 24) * Math.PI * 2;
            ctx.strokeStyle = goldSoft;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * 255, cy + Math.sin(a) * 255);
            ctx.lineTo(cx + Math.cos(a) * 282, cy + Math.sin(a) * 282);
            ctx.stroke();
        }

        DrawArcText(ctx, isReverse ? 'FRONTIER IMPERIAL TREASURY' : 'IMPERIAL JADE · PIXEL COIN', cx, cy, 336, -Math.PI * 0.86, -Math.PI * 0.14, false, '600 34px "Space Grotesk", serif', goldInk);
        DrawArcText(ctx, '250 PX · NEPHRITE', cx, cy, 338, Math.PI * 0.78, Math.PI * 0.22, true, '600 32px "JetBrains Mono", monospace', goldInk);

        // Central jade medallion typography
        ctx.textAlign = 'center';
        ctx.fillStyle = goldInk;
        ctx.font = '700 108px "Noto Serif SC", "Georgia", serif';
        ctx.fillText(isReverse ? '福' : '玉', cx, cy + 20);

        ctx.font = '600 34px "JetBrains Mono", monospace';
        ctx.fillText('250 PX', cx, cy + 114);
    }
    else if (piece.meshType === 'hex-chip')
    {
        // Precious Gemstone Elongated Chamfered Hex Chip (Jade · Emerald · Ruby · Sapphire · Black Opal)
        const inkLight = piece.inkHex || 'rgba(244, 250, 255, 0.92)';
        const inkShadow = 'rgba(4, 8, 10, 0.62)';

        // Outer beveled hexagonal channel
        const hexPts = [
            [cx, 74],
            [width - 82, 210],
            [width - 82, height - 210],
            [cx, height - 74],
            [82, height - 210],
            [82, 210]
        ];
        ctx.beginPath();
        hexPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
        ctx.closePath();
        ctx.lineWidth = 14;
        ctx.strokeStyle = inkShadow;
        ctx.stroke();
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = inkLight;
        ctx.stroke();

        // Top gemstone stamp & formula
        ctx.textAlign = 'center';
        ctx.fillStyle = inkLight;
        ctx.font = '700 40px "Space Grotesk", "Inter", sans-serif';
        ctx.fillText(isReverse ? 'PIXELCOIN' : piece.shortName.toUpperCase(), cx, 190);

        ctx.font = '500 22px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillText(isReverse ? piece.serial : (piece.gemFormula || 'GEM INGOT'), cx, 228);

        // Three stepped rising architectural pillars + orbital ring (Ref #2 signature relief)
        ctx.fillStyle = 'rgba(6, 12, 14, 0.34)';
        ctx.fillRect(cx - 170, 448, 46, 290);
        ctx.fillRect(cx - 94, 352, 50, 386);
        ctx.fillRect(cx - 12, 292, 54, 446);

        ctx.strokeStyle = inkLight;
        ctx.lineWidth = 8.5;
        ctx.strokeRect(cx - 170, 448, 46, 290);
        ctx.strokeRect(cx - 94, 352, 50, 386);
        ctx.strokeRect(cx - 12, 292, 54, 446);

        // Orbital arc & circular node
        ctx.beginPath();
        ctx.arc(cx - 50, 738, 218, -Math.PI * 0.85, -Math.PI * 0.08);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx + 135, 650, 54, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(6, 12, 14, 0.42)';
        ctx.fill();
        ctx.stroke();

        // Side vertical denomination code (150 PX · 300 PX · 750 PX · 1,500 PX · 3,000 PX)
        ctx.save();
        ctx.translate(width - 144, 430);
        ctx.rotate(Math.PI * 0.5);
        ctx.fillStyle = inkLight;
        ctx.font = '700 42px "JetBrains Mono", monospace';
        ctx.fillText(`${piece.pxValue.toLocaleString()} PX`, 0, 0);
        ctx.restore();
    }
    else if (piece.meshType === 'gold-bar-guilloche')
    {
        // New Ref #1 — MetalMark 500 Sacred-Geometry 24K Gold Minted Bar (5,000 PX)
        const darkGold = 'rgba(78, 50, 8, 0.86)';
        const brightGold = 'rgba(255, 246, 206, 0.90)';

        // Outer fine double guilloché frame
        ctx.strokeStyle = darkGold;
        ctx.lineWidth = 4;
        ctx.strokeRect(26, 26, width - 52, height - 52);
        ctx.strokeStyle = brightGold;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(36, 36, width - 72, height - 72);

        // Top corner header marks ("PixelMark" · "5000")
        ctx.fillStyle = darkGold;
        ctx.font = '700 28px "Space Grotesk", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('PixelMark', 54, 82);
        ctx.textAlign = 'right';
        ctx.font = '700 44px "Space Grotesk", sans-serif';
        ctx.fillText('5000', width - 54, 86);

        // Center sacred-geometry rayburst + interlocking hexagram + Bohr orbital rings
        const gCy = 550;
        ctx.save();
        ctx.translate(cx, gCy);

        // Fine radial sunburst guilloché rays
        ctx.strokeStyle = 'rgba(110, 74, 14, 0.34)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 64; i++)
        {
            const a = (i / 64) * Math.PI * 2;
            const len = (i % 2 === 0) ? 285 : 220;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 62, Math.sin(a) * 62);
            ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
            ctx.stroke();
        }

        // Interlocking sacred hexagram
        const drawPoly = (r, rot, sides) =>
        {
            ctx.beginPath();
            for (let i = 0; i <= sides; i++)
            {
                const a = rot + (i / sides) * Math.PI * 2;
                const px = Math.cos(a) * r;
                const py = Math.sin(a) * r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();
        };

        ctx.strokeStyle = darkGold;
        ctx.lineWidth = 2.6;
        drawPoly(245, -Math.PI * 0.5, 6);
        drawPoly(245, -Math.PI * 0.5, 3);
        drawPoly(245, Math.PI * 0.5, 3);

        // Concentric atomic Bohr electron rings (exact Ref #1 back/front motif)
        for (let ring = 1; ring <= 4; ring++)
        {
            const rr = 58 + ring * 26;
            ctx.strokeStyle = 'rgba(84, 54, 10, 0.62)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, rr, 0, Math.PI * 2);
            ctx.stroke();

            // Electron dots on orbital shells
            const dots = ring * 4;
            ctx.fillStyle = darkGold;
            for (let d = 0; d < dots; d++)
            {
                const a = (d / dots) * Math.PI * 2 + ring * 0.4;
                ctx.beginPath();
                ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Central recessed dark gold triangle prism
        ctx.fillStyle = 'rgba(54, 34, 6, 0.92)';
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.lineTo(44, 32);
        ctx.lineTo(-44, 32);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = brightGold;
        ctx.beginPath();
        ctx.arc(0, 4, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Stacked "AU / RU / M" left typography + right atomic property column (exact Ref #1 layout!)
        ctx.textAlign = 'left';
        ctx.fillStyle = darkGold;
        ctx.font = '700 62px "Space Grotesk", sans-serif';
        ctx.fillText('AU', 54, 905);
        ctx.fillText('RU', 54, 962);
        ctx.fillText('M', 54, 1019);

        ctx.font = '600 17px "JetBrains Mono", monospace';
        const props = [
            ['SYM', 'Au'],
            ['NUM', '79'],
            ['MASS', '196.9'],
            ['PURE', '999.9'],
            ['VAL', '5000 PX']
        ];
        props.forEach((row, idx) =>
        {
            const y = 875 + idx * 34;
            ctx.textAlign = 'right';
            ctx.fillStyle = 'rgba(92, 60, 12, 0.72)';
            ctx.fillText(row[0], width - 148, y);
            ctx.fillStyle = darkGold;
            ctx.fillText(row[1], width - 54, y);
        });

        // Bottom bold 5,000 PX & 24K Assay Legend + fine guilloché wave lines
        ctx.textAlign = 'left';
        ctx.fillStyle = darkGold;
        ctx.font = '700 84px "Space Grotesk", sans-serif';
        ctx.fillText('5,000', 54, 1140);

        ctx.font = '600 22px "Space Grotesk", sans-serif';
        ctx.fillText(isReverse ? 'CERTIFIED ASSAY · FRONTIER BANK' : '24 KARAT GOLD · 500G MINTED BAR', 54, 1185);
        ctx.font = '600 18px "JetBrains Mono", monospace';
        ctx.fillText(`999.9 PURE · SERIAL ${piece.serial} · PIXELCOIN`, 54, 1220);

        // Guilloché wave curves across bottom footer
        ctx.strokeStyle = 'rgba(94, 62, 12, 0.42)';
        ctx.lineWidth = 1.4;
        for (let w = 0; w < 9; w++)
        {
            ctx.beginPath();
            for (let x = 44; x <= width - 44; x += 12)
            {
                const y = 1265 + w * 6 + Math.sin(x * 0.025 + w * 0.35) * 9;
                if (x === 44) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
    }
    else
    {
        // Sovereign 1kg Reserve Bar (25,000 PX)
        const darkGold = 'rgba(68, 44, 6, 0.90)';
        const brightGold = 'rgba(255, 248, 212, 0.88)';

        DrawRoundedRectPath(ctx, 44, 44, width - 88, height - 88, 24);
        ctx.lineWidth = 8;
        ctx.strokeStyle = darkGold;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = darkGold;
        ctx.font = '700 44px "Space Grotesk", sans-serif';
        ctx.fillText('FRONTIER', cx, 175);
        ctx.font = '600 22px "JetBrains Mono", monospace';
        ctx.fillText('SOVEREIGN TREASURY', cx, 218);

        DrawPixelChevronMark(ctx, cx, 420, 96, darkGold);
        DrawPixelChevronMark(ctx, cx - 3, 417, 96, brightGold);

        ctx.fillStyle = darkGold;
        ctx.font = '700 58px "Space Grotesk", sans-serif';
        ctx.fillText('1000g', cx, 670);
        ctx.font = '600 32px "Space Grotesk", sans-serif';
        ctx.fillText('FINE GOLD', cx, 730);
        ctx.font = '700 52px "JetBrains Mono", monospace';
        ctx.fillText('999.9', cx, 805);

        ctx.strokeStyle = darkGold;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(140, 880);
        ctx.lineTo(width - 140, 880);
        ctx.stroke();

        ctx.font = '700 68px "Space Grotesk", sans-serif';
        ctx.fillText('25,000 PX', cx, 985);

        ctx.font = '600 26px "JetBrains Mono", monospace';
        ctx.fillText(`ASSAY № ${piece.serial}`, cx, 1185);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
}
