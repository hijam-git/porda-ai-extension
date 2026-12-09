// Decides whether PordaAI should run on a given site.
//
// Two modes (settings.siteMode):
//   "all"      - run everywhere except hostnames in settings.whitelist (exclusion list).
//                This is the default and matches the behaviour before site modes existed.
//   "selected" - run only on sites in settings.allowlist. An allowlist entry also
//                matches its subdomains, so "facebook.com" covers www./m./web.facebook.com.
//
// Shared by the popup (loaded as an ES module) and the content script (bundled by Vite).

export const SITE_MODE_ALL = "all";
export const SITE_MODE_SELECTED = "selected";

// Turns user input such as "https://www.Facebook.com/foo" into "facebook.com".
// Returns "" if nothing usable is left.
export function normalizeSite(input) {
    if (typeof input !== "string") return "";
    let host = input.trim().toLowerCase();
    if (!host) return "";

    // Accept full URLs as well as bare hostnames.
    try {
        const url = new URL(host.includes("://") ? host : `http://${host}`);
        host = url.hostname;
    } catch {
        return "";
    }

    host = host.replace(/\.$/, "").replace(/^www\./, "");
    // Must look like a hostname: letters, digits, dots, hyphens (IDNs are punycode here).
    if (!/^[a-z0-9.-]+$/.test(host) || host.startsWith(".") || host.includes("..")) {
        return "";
    }
    return host;
}

// True if hostname is the allowlist entry itself or one of its subdomains.
export function hostMatchesEntry(hostname, entry) {
    if (!hostname || !entry) return false;
    const host = hostname.toLowerCase().replace(/\.$/, "");
    return host === entry || host.endsWith(`.${entry}`);
}

export function isInAllowlist(hostname, allowlist) {
    return (allowlist || []).some((entry) => hostMatchesEntry(hostname, entry));
}

export function isSiteEnabled(hostname, settings) {
    if (!settings) return true;
    if (settings.siteMode === SITE_MODE_SELECTED) {
        return isInAllowlist(hostname, settings.allowlist);
    }
    return !(settings.whitelist || []).includes(hostname);
}
