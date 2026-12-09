import {
    SITE_MODE_ALL,
    SITE_MODE_SELECTED,
    normalizeSite,
    hostMatchesEntry,
    isSiteEnabled,
} from '../site-filter.js';

// Hostname of the active tab, or "" when it isn't a normal web page (chrome://, new tab, ...).
let currentHostname = '';
let currentTabId = null;

document.addEventListener('DOMContentLoaded', () => {
    loadCheckboxStates();

    document.getElementById('whitelist').addEventListener('change', onSiteToggleChange);
    document.getElementById('site-mode-selected').addEventListener('change', onSiteModeChange);
    document.getElementById('allowlist-form').addEventListener('submit', onAllowlistAdd);

    // document.getElementById('porda-status').addEventListener('click', saveCheckboxStates);
    // document.getElementById('save').addEventListener('click', saveCheckboxStates);


    // Attach event listeners to save settings automatically when they change
    document.getElementById('porda-status').addEventListener('change', saveCheckboxStates);
    document.getElementById('male').addEventListener('change', saveCheckboxStates);
    document.getElementById('female').addEventListener('change', saveCheckboxStates);
    // document.getElementById('ads').addEventListener('change', saveCheckboxStates); // Hidden: Ads blocker removed
    document.getElementById('image').addEventListener('change', saveCheckboxStates);
    document.getElementById('video').addEventListener('change', saveCheckboxStates);
    document.getElementById('object-cover-blur').addEventListener('change', saveCheckboxStates);
    document.getElementById('object-cover-color').addEventListener('change', saveCheckboxStates);
    //document.getElementById('full-img-blur').addEventListener('change', saveCheckboxStates);
    document.getElementById('full-img-color').addEventListener('change', saveCheckboxStates);
    document.getElementById('roundbox').addEventListener('change', saveCheckboxStates);
    document.getElementById('color-picker').addEventListener('input', saveCheckboxStates);
    document.getElementById('accuracy-slider').addEventListener('input', saveCheckboxStates);

    document.getElementById('object-cover-blur-video').addEventListener('change', saveCheckboxStates);
    document.getElementById('object-cover-color-video').addEventListener('change', saveCheckboxStates);
    document.getElementById('img-bg-color-video').addEventListener('change', saveCheckboxStates);
    document.getElementById('roundbox-video').addEventListener('change', saveCheckboxStates);
    document.getElementById('color-picker-video').addEventListener('input', saveCheckboxStates);
    document.getElementById('accuracy-slider-video').addEventListener('input', saveCheckboxStates);
    
    document.getElementById('initially-img-blur').addEventListener('input', saveCheckboxStates);
    document.getElementById('block-all-image').addEventListener('input', saveCheckboxStates);









    // Update slider value display
    const accuracySlider = document.getElementById('accuracy-slider');
    const accuracyValue = document.getElementById('accuracy-value');
    accuracySlider.addEventListener('input', () => {
        accuracyValue.textContent = accuracySlider.value;
    });
    // Update slider value display
    const accuracySliderVideo = document.getElementById('accuracy-slider-video');
    const accuracyValueVideo = document.getElementById('accuracy-value-video');
    accuracySliderVideo.addEventListener('input', () => {
        accuracyValueVideo.textContent = accuracySliderVideo.value;
    });
});

let loadedSettings;
function saveCheckboxStates() {
    const pordaAppStatus = document.getElementById('porda-status').checked;
    const isDetectMale = document.getElementById('male').checked;
    const isDetectFemale = document.getElementById('female').checked;
    const isDetectAds = false; // document.getElementById('ads').checked; // Hidden: Ads blocker removed
    const isDetectImage = document.getElementById('image').checked;
    const isDetectVideo = document.getElementById('video').checked;

    const isObjectCoverBlur = document.getElementById('object-cover-blur').checked;
    const isObjectCoverColor = document.getElementById('object-cover-color').checked;
    const isBgImgColor = document.getElementById('full-img-color').checked;
    const isFullImgBlur = false;//document.getElementById('full-img-blur').checked;
    const accuracyScore = document.getElementById('accuracy-slider').value;
    const colorPickerValue = document.getElementById('color-picker').value;
    const isRoundBox = document.getElementById('roundbox').checked;


    const isObjectCoverBlurVideo = document.getElementById('object-cover-blur-video').checked;
    const isObjectCoverColorVideo = document.getElementById('object-cover-color-video').checked;
    const isObjectCoverBgVideo = document.getElementById('img-bg-color-video').checked;
    const accuracyScoreVideo = document.getElementById('accuracy-slider-video').value;
    const colorPickerValueVideo = document.getElementById('color-picker-video').value;
    const isRoundBoxVideo = document.getElementById('roundbox-video').checked;

    const isInitiallyImgBlur = document.getElementById('initially-img-blur').checked;
    const isBlockAllImage = document.getElementById('block-all-image').checked;











    const targetClasses = [];
    if (isDetectMale) targetClasses.push(0);//body,face,Head classes will be always default 
    if (isDetectFemale) targetClasses.push(1);//body,face,head classes will be always default 
    const accuracyScoreNumber = parseInt(accuracyScore)
    const accuracyScoreNumberVideo = parseInt(accuracyScoreVideo)

    // Site lists are edited by their own handlers (onSiteToggleChange, onAllowlistAdd, ...);
    // here we only carry the current values along.
    const whitelist = loadedSettings.whitelist || [];
    const allowlist = loadedSettings.allowlist || [];
    const siteMode = loadedSettings.siteMode || SITE_MODE_ALL;

    const pordaSettings = {
        pordaAppStatus: pordaAppStatus,
        isDetectMale: isDetectMale,
        isDetectFemale: isDetectFemale,
        isDetectAds: isDetectAds,
        isDetectImage: isDetectImage,
        isDetectVideo: isDetectVideo,


        isObjectCoverBlur: isObjectCoverBlur,
        isObjectCoverColor: isObjectCoverColor,
        isBgImgColor: isBgImgColor,
        isFullImgBlur: isFullImgBlur,
        accuracyScore: accuracyScore,
        accuracyScoreNumber: accuracyScoreNumber,
        colorPickerValue: colorPickerValue,
        isRoundBox: isRoundBox,

        isObjectCoverBlurVideo: isObjectCoverBlurVideo,
        isObjectCoverColorVideo: isObjectCoverColorVideo,
        isObjectCoverBgVideo: isObjectCoverBgVideo,
        colorPickerValueVideo: colorPickerValueVideo,
        accuracyScoreVideo: accuracyScoreVideo,
        accuracyScoreNumberVideo: accuracyScoreNumberVideo,
        isRoundBoxVideo: isRoundBoxVideo,

        isInitiallyImgBlur:isInitiallyImgBlur,
        isBlockAllImage:isBlockAllImage,


        targetClasses: targetClasses,
        whitelist: whitelist,
        siteMode: siteMode,
        allowlist: allowlist
    };
    loadedSettings = pordaSettings;
    //chrome.storage.local
    return new Promise((resolve) => chrome.storage.sync.set({ pordaSettings: pordaSettings }, () => {
        console.log('Project settings saved');
        resolve();

        // Send message to offscreen with updated settings
        chrome.runtime.sendMessage({ type: "updateSettings", updatedSettings: pordaSettings })
            .then(response => {
                console.log('Message sent to offscreen', response);
            })
            .catch(error => {
                console.error('Error sending message to offscreen', error);
            });

    }));
}

function loadCheckboxStates() {
    chrome.storage.sync.get(['pordaSettings'], (result) => {
        loadedSettings = result.pordaSettings || getDefaultSettings();

        document.getElementById('porda-status').checked = loadedSettings.pordaAppStatus;
        document.getElementById('male').checked = loadedSettings.isDetectMale;
        document.getElementById('female').checked = loadedSettings.isDetectFemale;
        // document.getElementById('ads').checked = loadedSettings.isDetectAds; // Hidden: Ads blocker removed
        document.getElementById('image').checked = loadedSettings.isDetectImage;
        document.getElementById('video').checked = loadedSettings.isDetectVideo;
        document.getElementById('object-cover-blur').checked = loadedSettings.isObjectCoverBlur;
        document.getElementById('object-cover-color').checked = loadedSettings.isObjectCoverColor;
        document.getElementById('roundbox').checked = loadedSettings.isRoundBox;
        //document.getElementById('full-img-blur').checked = loadedSettings.isFullImgBlur;
        document.getElementById('full-img-color').checked = loadedSettings.isBgImgColor;
        document.getElementById('accuracy-slider').value = loadedSettings.accuracyScoreNumber;
        document.getElementById('accuracy-value').textContent = loadedSettings.accuracyScore;
        document.getElementById('color-picker').value = loadedSettings.colorPickerValue;
        document.getElementById('object-cover-blur').checked = loadedSettings.isObjectCoverBlur;

        document.getElementById('object-cover-blur-video').checked = loadedSettings.isObjectCoverBlurVideo;
        document.getElementById('object-cover-color-video').checked = loadedSettings.isObjectCoverColorVideo;
        document.getElementById('img-bg-color-video').checked = loadedSettings.isObjectCoverBgVideo;
        document.getElementById('roundbox-video').checked = loadedSettings.isRoundBoxVideo;
        document.getElementById('accuracy-slider-video').value = loadedSettings.accuracyScoreNumberVideo;
        document.getElementById('accuracy-value-video').textContent = loadedSettings.accuracyScoreVideo;
        document.getElementById('color-picker-video').value = loadedSettings.colorPickerValueVideo;
        
        document.getElementById('initially-img-blur').checked = loadedSettings.isInitiallyImgBlur;
        document.getElementById('block-all-image').checked = loadedSettings.isBlockAllImage;





        // Get the current hostname and load the per-site status
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const currentTab = tabs[0];
            currentHostname = '';
            currentTabId = currentTab ? currentTab.id : null;
            try {
                const url = new URL(currentTab.url);
                if (url.protocol === 'http:' || url.protocol === 'https:') {
                    currentHostname = url.hostname;
                }
            } catch (e) {
                // No URL (e.g. a restricted page) - leave currentHostname empty.
            }
            renderSiteSection();
        });
    });
}

// ---------- Per-site controls ----------

function renderSiteSection() {
    const isSelectedMode = loadedSettings.siteMode === SITE_MODE_SELECTED;

    document.getElementById('site-mode-selected').checked = isSelectedMode;
    document.getElementById('allowlist-panel').hidden = !isSelectedMode;

    const siteToggle = document.getElementById('whitelist');
    const host = document.getElementById('hostname');
    if (currentHostname) {
        host.textContent = currentHostname;
        siteToggle.disabled = false;
        siteToggle.checked = isSiteEnabled(currentHostname, loadedSettings);
    } else {
        host.textContent = 'Not available on this page';
        siteToggle.disabled = true;
        siteToggle.checked = false;
    }

    renderAllowlist();
}

function renderAllowlist() {
    const allowlist = loadedSettings.allowlist || [];
    const list = document.getElementById('allowlist-items');
    list.replaceChildren();

    allowlist.forEach((entry) => {
        const item = document.createElement('li');

        const name = document.createElement('span');
        name.textContent = entry;

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '×';
        remove.title = `Remove ${entry}`;
        remove.addEventListener('click', () => {
            loadedSettings.allowlist = (loadedSettings.allowlist || []).filter((e) => e !== entry);
            saveCheckboxStates();
            renderSiteSection();
        });

        item.append(name, remove);
        list.appendChild(item);
    });

    document.getElementById('allowlist-empty').hidden = allowlist.length > 0;
}

async function onSiteToggleChange(event) {
    if (!currentHostname) return;
    const enable = event.target.checked;

    if (loadedSettings.siteMode === SITE_MODE_SELECTED) {
        const allowlist = loadedSettings.allowlist || [];
        if (enable) {
            const entry = normalizeSite(currentHostname);
            if (entry && !allowlist.includes(entry)) allowlist.push(entry);
            loadedSettings.allowlist = allowlist;
        } else {
            // Remove every entry that covers this host (e.g. "facebook.com" when on m.facebook.com).
            loadedSettings.allowlist = allowlist.filter((e) => !hostMatchesEntry(currentHostname, e));
        }
    } else {
        const whitelist = loadedSettings.whitelist || [];
        if (!enable && !whitelist.includes(currentHostname)) {
            whitelist.push(currentHostname);
        } else if (enable) {
            const index = whitelist.indexOf(currentHostname);
            if (index !== -1) whitelist.splice(index, 1);
        }
        loadedSettings.whitelist = whitelist;
    }

    const saved = saveCheckboxStates();
    renderSiteSection();

    // Newly allowed site: start PordaAI in this tab now instead of after a reload.
    if (enable && loadedSettings.siteMode === SITE_MODE_SELECTED) {
        await saved;
        await startInCurrentTab();
    }
}

async function startInCurrentTab() {
    if (currentTabId == null) return;
    try {
        const [probe] = await chrome.scripting.executeScript({
            target: { tabId: currentTabId },
            func: () => !!self.__pordaContentLoaded,
        });
        if (probe && probe.result) return;
        await chrome.scripting.executeScript({
            target: { tabId: currentTabId },
            files: ['scripts/content/content.js'],
        });
    } catch (e) {
        console.warn('PordaAI: could not start on this tab', e);
    }
}

function onSiteModeChange(event) {
    loadedSettings.siteMode = event.target.checked ? SITE_MODE_SELECTED : SITE_MODE_ALL;
    saveCheckboxStates();
    renderSiteSection();
}

function onAllowlistAdd(event) {
    event.preventDefault();
    const input = document.getElementById('allowlist-input');
    const error = document.getElementById('allowlist-error');
    const entry = normalizeSite(input.value);

    if (!entry) {
        error.textContent = 'Enter a site like facebook.com';
        error.hidden = false;
        return;
    }
    error.hidden = true;

    const allowlist = loadedSettings.allowlist || [];
    if (!allowlist.includes(entry)) allowlist.push(entry);
    loadedSettings.allowlist = allowlist;
    input.value = '';

    saveCheckboxStates();
    renderSiteSection();
}

function getDefaultSettings() {
    const defaultSettings = {
        pordaAppStatus: true,
        isDetectMale: false,
        isDetectFemale: true,
        isDetectAds: false,
        isDetectImage: true,
        isDetectVideo: true,

        isObjectCoverBlur: true,
        isObjectCoverColor: false,
        colorPickerValue: '#B4B4B4',
        isRoundBox: true,
        isBgImgColor: false,
        isFullImgBlur: false,
        accuracyScore: "40",
        accuracyScoreNumber: 40,

        isObjectCoverBlurVideo: true,
        isObjectCoverColorVideo: false,
        isObjectCoverBgVideo: false,
        colorPickerValueVideo: '#B4B4B4',
        isRoundBoxVideo: true,
        accuracyScoreVideo: "55",
        accuracyScoreNumberVideo: 55,


        isInitiallyImgBlur: true,
        isBlockAllImage:false,


        targetClasses: [1],
        whitelist: [],
        siteMode: 'all',
        allowlist: []

    }
    return defaultSettings;

}