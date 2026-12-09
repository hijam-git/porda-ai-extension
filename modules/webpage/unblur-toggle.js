// Per-image "show / blur again" toggle for images PordaAI has covered.
//
// Covered images get their src/srcset/... replaced by a processed blob (see
// replaceImgSrc in renderBoxImg.js), or, for small images, a CSS blur filter.
// This module remembers the original sources and the processed Blob for each
// covered image so it can switch between them, and shows one shared floating
// button over the covered image under the pointer.

const XLINK_NS = "http://www.w3.org/1999/xlink";
// Same rule replaceImgSrc uses to decide which attributes it overwrites.
const SRC_ATTR = /src/;
const MIN_IMAGE_SIZE = 60; // px; no button on smaller images
const BUTTON_INSET = 8; // px from the image's top-right corner

// img -> state
//   kind "src": { kind, original, blob, blurredUrl, revealed }
//   kind "css": { kind, srcKey, filter, revealed }
const states = new WeakMap();

// ---------------------------------------------------------------------------
// Source bookkeeping
// ---------------------------------------------------------------------------

function snapshotSources(img) {
    const attrs = [];
    for (const attr of Array.from(img.attributes)) {
        if (SRC_ATTR.test(attr.name)) attrs.push([attr.name, attr.value]);
    }

    const sources = [];
    const picture = img.closest ? img.closest("picture") : null;
    if (picture) {
        picture.querySelectorAll("source").forEach((source) => {
            for (const name of ["srcset", "data-srcset"]) {
                if (source.hasAttribute(name)) {
                    sources.push([source, name, source.getAttribute(name)]);
                }
            }
        });
    }

    const xlinkHref = img.hasAttributeNS(XLINK_NS, "href")
        ? img.getAttributeNS(XLINK_NS, "href")
        : null;
    const href =
        xlinkHref === null && img.hasAttribute("href")
            ? img.getAttribute("href")
            : null;

    return { attrs, sources, xlinkHref, href };
}

// The value used to recognise "which image is this element showing right now".
function currentSrcKey(img) {
    if (img.hasAttribute("src")) return img.getAttribute("src");
    if (img.hasAttribute("srcset")) return img.getAttribute("srcset");
    if (img.hasAttributeNS(XLINK_NS, "href")) return img.getAttributeNS(XLINK_NS, "href");
    return img.getAttribute("href");
}

function snapshotSrcKey(snap) {
    const byName = new Map(snap.attrs);
    if (byName.has("src")) return byName.get("src");
    if (byName.has("srcset")) return byName.get("srcset");
    return snap.xlinkHref !== null ? snap.xlinkHref : snap.href;
}

function restoreSnapshot(img, snap) {
    for (const [name, value] of snap.attrs) img.setAttribute(name, value);
    for (const [source, name, value] of snap.sources) source.setAttribute(name, value);
    if (snap.xlinkHref !== null) img.setAttributeNS(XLINK_NS, "href", snap.xlinkHref);
    else if (snap.href !== null) img.setAttribute("href", snap.href);
}

// Mirrors replaceImgSrc: point every source the snapshot knows about at url.
function applyUrl(img, snap, url) {
    for (const [name] of snap.attrs) img.setAttribute(name, url);
    for (const [source, name] of snap.sources) source.setAttribute(name, url);
    if (snap.xlinkHref !== null) img.setAttributeNS(XLINK_NS, "href", url);
    else if (snap.href !== null) img.setAttribute("href", url);
}

function forget(img) {
    const state = states.get(img);
    if (state && state.kind === "src" && state.blurredUrl && state.revealed) {
        URL.revokeObjectURL(state.blurredUrl);
    }
    states.delete(img);
    delete img.dataset.pordaUserRevealed;
    if (button && currentTarget === img) hideButton();
}

// Called by replaceImgSrc right before it overwrites the image's sources.
export function rememberOriginalSources(img) {
    const previous = states.get(img);
    if (previous && previous.kind === "src" && currentSrcKey(img) === previous.blurredUrl) {
        // Being re-covered while it shows our own blob: keep the real originals.
        return;
    }
    if (previous) forget(img);
    states.set(img, {
        kind: "src",
        original: snapshotSources(img),
        blob: null,
        blurredUrl: null,
        revealed: false,
    });
}

// Called by replaceImgSrc right after it pointed the image at the processed blob.
export function rememberCoveredImage(img, blurredUrl, blob) {
    const state = states.get(img);
    if (!state || state.kind !== "src" || !blob) return;
    state.blob = blob;
    state.blurredUrl = blurredUrl;
    state.revealed = false;
}

// Small images are covered with a CSS filter instead of a processed blob.
export function rememberCssCoveredImage(img, filter) {
    states.set(img, {
        kind: "css",
        srcKey: currentSrcKey(img),
        filter,
        revealed: false,
    });
}

// For the MutationObserver: true if the src change on img was made by PordaAI
// itself (covering or toggling) and must not trigger detection again. If the
// page loaded a different image into the same element, the old state is
// dropped and false is returned so the new image is processed normally.
export function isOwnSrcChange(img) {
    const state = states.get(img);
    if (!state) return false;

    const current = currentSrcKey(img);
    if (state.kind === "css") {
        if (current !== state.srcKey) forget(img);
        return false;
    }

    if (state.blurredUrl && current === state.blurredUrl) return true;
    if (state.revealed && current === snapshotSrcKey(state.original)) return true;

    forget(img);
    return false;
}

function isToggleable(img) {
    const state = states.get(img);
    return !!state && (state.kind === "css" || !!state.blob);
}

function isRevealed(img) {
    const state = states.get(img);
    return !!state && state.revealed;
}

// Switches img between covered and original. Returns the new "revealed" state.
export function toggleImage(img) {
    const state = states.get(img);
    if (!state || !isToggleable(img)) return false;

    if (state.kind === "css") {
        state.revealed = !state.revealed;
        img.style.filter = state.revealed ? "none" : state.filter;
    } else if (!state.revealed) {
        state.revealed = true;
        restoreSnapshot(img, state.original);
        // Free the blob URL; a fresh one is made from state.blob when covering again.
        if (state.blurredUrl) URL.revokeObjectURL(state.blurredUrl);
        state.blurredUrl = null;
    } else {
        state.revealed = false;
        state.blurredUrl = URL.createObjectURL(state.blob);
        applyUrl(img, state.original, state.blurredUrl);
    }

    if (state.revealed) img.dataset.pordaUserRevealed = "true";
    else delete img.dataset.pordaUserRevealed;
    return state.revealed;
}

// ---------------------------------------------------------------------------
// Floating button
// ---------------------------------------------------------------------------

// Icon paths (24x24). Built with DOM APIs rather than markup strings so it also
// works on pages that enforce Trusted Types (e.g. YouTube).
const EYE_PATH =
    "M12 5C6.5 5 2.7 9.2 1.5 12c1.2 2.8 5 7 10.5 7s9.3-4.2 10.5-7C21.3 9.2 17.5 5 12 5Zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9Zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z";
const EYE_OFF_PATH =
    "M3.3 2 2 3.3l3.1 3.1C3.4 7.8 2.2 9.8 1.5 12c1.2 2.8 5 7 10.5 7 2 0 3.8-.6 5.3-1.4l3.4 3.4 1.3-1.3L3.3 2ZM12 16.5A4.5 4.5 0 0 1 7.5 12c0-.8.2-1.5.6-2.2l1.5 1.5a2.5 2.5 0 0 0 3.1 3.1l1.5 1.5c-.7.4-1.4.6-2.2.6Zm0-11.5c-1.6 0-3 .4-4.3.9l2.1 2.1c.7-.3 1.4-.5 2.2-.5a4.5 4.5 0 0 1 4.5 4.5c0 .8-.2 1.5-.5 2.2l3.2 3.2c1.6-1.3 2.8-3 3.3-4.4C21.3 9.2 17.5 5 12 5Z";
const SVG_NS = "http://www.w3.org/2000/svg";

const BUTTON_CSS = `
:host { all: initial; }
button {
    position: fixed;
    display: none;
    align-items: center;
    gap: 5px;
    padding: 5px 10px 5px 8px;
    border: none;
    border-radius: 999px;
    background: rgba(20, 20, 20, 0.72);
    color: #ffffff;
    font: 600 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    cursor: pointer;
    pointer-events: auto;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(4px);
    transition: background-color 0.15s ease;
}
button.visible { display: inline-flex; }
button:hover, button:focus-visible { background: rgba(0, 150, 100, 0.92); outline: none; }
svg { width: 16px; height: 16px; fill: currentColor; }
`;

let enabled = false;
let host = null;
let button = null;
let currentTarget = null;
let iconPath = null;
let labelText = null;
let pointerX = 0;
let pointerY = 0;
let framePending = false;

function ensureButton() {
    if (host && host.isConnected) return;
    if (!host) {
        host = document.createElement("porda-unblur-toggle");
        host.style.cssText =
            "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
        const shadow = host.attachShadow({ mode: "closed" });
        const style = document.createElement("style");
        style.textContent = BUTTON_CSS;
        button = document.createElement("button");
        button.type = "button";
        const icon = document.createElementNS(SVG_NS, "svg");
        icon.setAttribute("viewBox", "0 0 24 24");
        icon.setAttribute("aria-hidden", "true");
        iconPath = document.createElementNS(SVG_NS, "path");
        icon.appendChild(iconPath);
        labelText = document.createElement("span");
        button.append(icon, labelText);
        shadow.append(style, button);

        button.addEventListener("click", onButtonClick);
        // Keep the page (e.g. a link or photo viewer under the image) from reacting.
        for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "dblclick", "contextmenu"]) {
            button.addEventListener(type, (event) => event.stopPropagation());
        }
    }
    (document.body || document.documentElement).appendChild(host);
}

function renderButtonState() {
    const revealed = isRevealed(currentTarget);
    iconPath.setAttribute("d", revealed ? EYE_OFF_PATH : EYE_PATH);
    labelText.textContent = revealed ? "Blur" : "Show";
    const label = revealed ? "Blur this image again (PordaAI)" : "Show this image (PordaAI)";
    button.title = label;
    button.setAttribute("aria-label", label);
}

function showButtonFor(img, rect) {
    ensureButton();
    currentTarget = img;
    renderButtonState();
    button.classList.add("visible");

    const width = button.offsetWidth;
    const left = Math.max(4, Math.min(rect.right, window.innerWidth) - width - BUTTON_INSET);
    const top = Math.max(4, rect.top + BUTTON_INSET);
    button.style.left = `${left}px`;
    button.style.top = `${top}px`;
}

function hideButton() {
    currentTarget = null;
    if (button) button.classList.remove("visible");
}

function isPointOverButton(x, y) {
    if (!button || !button.classList.contains("visible")) return false;
    const r = button.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

function findCoveredImageAt(x, y) {
    // elementsFromPoint also returns elements under transparent overlays,
    // which sites like Facebook and YouTube put on top of their images.
    for (const element of document.elementsFromPoint(x, y)) {
        if (element === host) continue;
        if (states.has(element) && isToggleable(element)) return element;
    }
    return null;
}

function updateFromPointer() {
    framePending = false;
    if (!enabled) return;
    if (isPointOverButton(pointerX, pointerY)) return;

    const img = findCoveredImageAt(pointerX, pointerY);
    if (!img) {
        hideButton();
        return;
    }
    const rect = img.getBoundingClientRect();
    if (rect.width < MIN_IMAGE_SIZE || rect.height < MIN_IMAGE_SIZE) {
        hideButton();
        return;
    }
    showButtonFor(img, rect);
}

function onPointerMove(event) {
    if (event.pointerType === "touch") return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!framePending) {
        framePending = true;
        requestAnimationFrame(updateFromPointer);
    }
}

function onButtonClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!currentTarget || !currentTarget.isConnected) {
        hideButton();
        return;
    }
    toggleImage(currentTarget);
    renderButtonState();
}

export function setUnblurButtonEnabled(on) {
    if (on === enabled) return;
    enabled = on;
    if (on) {
        document.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
        window.addEventListener("scroll", hideButton, { capture: true, passive: true });
        window.addEventListener("blur", hideButton);
    } else {
        document.removeEventListener("pointermove", onPointerMove, { capture: true });
        window.removeEventListener("scroll", hideButton, { capture: true });
        window.removeEventListener("blur", hideButton);
        hideButton();
    }
}

// The button is on by default; settings.showUnblurButton === false turns it off.
export function shouldShowUnblurButton(settings) {
    return !!settings && settings.pordaAppStatus !== false && settings.showUnblurButton !== false;
}
