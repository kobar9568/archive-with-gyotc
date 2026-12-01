const MENU_ID = "archive-with-gyotc";
const MENU_TITLE = "Archive with gyotc";
const COMMAND_NAME = "archive-current-page";
const DEFAULT_SETTINGS = {
  replaceTweetUsernameWithI: false,
  trimBirdwatchQueryParams: true,
};

function ensureMenu() {
  try {
    browser.contextMenus.removeAll();
  } catch (error) {
    console.error("Failed to clear context menus:", error);
  }

  browser.contextMenus.create({
    id: MENU_ID,
    title: MENU_TITLE,
    contexts: ["page", "frame", "selection", "link", "image", "video", "audio"],
  });
}

function isTweetStatusUrl(url) {
  const hostname = url.hostname.toLowerCase();
  const supportedHosts = new Set([
    "x.com",
    "www.x.com",
    "mobile.x.com",
    "twitter.com",
    "www.twitter.com",
    "mobile.twitter.com",
  ]);

  if (!supportedHosts.has(hostname)) {
    return false;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  return segments.length >= 3 && segments[1] === "status" && segments[2].length > 0;
}

function isBirdwatchUrl(url) {
  const hostname = url.hostname.toLowerCase();
  const supportedHosts = new Set([
    "x.com",
    "www.x.com",
    "mobile.x.com",
    "twitter.com",
    "www.twitter.com",
    "mobile.twitter.com",
  ]);

  if (!supportedHosts.has(hostname)) {
    return false;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  return segments.length >= 3 && segments[0] === "i" && segments[1] === "birdwatch" && segments[2] === "t" && segments[3] && segments[3].length > 0;
}

function replaceTweetUsernameWithI(pageUrl) {
  let url;
  try {
    url = new URL(pageUrl);
  } catch (error) {
    console.error("Invalid tweet URL:", pageUrl, error);
    return pageUrl;
  }

  if (!isTweetStatusUrl(url)) {
    return pageUrl;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  segments[0] = "i";
  url.pathname = `/${segments.join("/")}`;
  return url.toString();
}

function trimBirdwatchQueryParams(pageUrl) {
  let url;
  try {
    url = new URL(pageUrl);
  } catch (error) {
    console.error("Invalid birdwatch URL:", pageUrl, error);
    return pageUrl;
  }

  if (!isBirdwatchUrl(url)) {
    return pageUrl;
  }

  url.search = "";
  url.hash = "";
  return url.toString();
}

async function transformPageUrl(pageUrl) {
  const settings = await browser.storage.local.get(DEFAULT_SETTINGS);

  let transformedUrl = pageUrl;

  if (settings.trimBirdwatchQueryParams) {
    transformedUrl = trimBirdwatchQueryParams(transformedUrl);
  }

  if (settings.replaceTweetUsernameWithI) {
    transformedUrl = replaceTweetUsernameWithI(transformedUrl);
  }

  return transformedUrl;
}

function buildArchiveUrl(pageUrl) {
  return `https://gyo.tc/${pageUrl}`;
}

browser.runtime.onInstalled.addListener(() => {
  ensureMenu();
});

browser.runtime.onStartup.addListener(() => {
  ensureMenu();
});

async function archivePage(pageUrl, tab) {
  if (!pageUrl) {
    return;
  }

  let parsed;
  try {
    parsed = new URL(pageUrl);
  } catch (error) {
    console.error("Invalid page URL:", pageUrl, error);
    return;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    console.warn("Unsupported protocol for archiving:", parsed.protocol);
    return;
  }

  const transformedUrl = await transformPageUrl(pageUrl);

  const createProperties = {
    url: buildArchiveUrl(transformedUrl),
  };

  if (tab && typeof tab.index === "number") {
    createProperties.index = tab.index + 1;
  }

  browser.tabs.create(createProperties);
}

browser.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) {
    return;
  }

  await archivePage(info.pageUrl, tab);
});

browser.commands.onCommand.addListener(async (command, tab) => {
  if (command !== COMMAND_NAME) {
    return;
  }

  let activeTab = tab;
  if (!activeTab || !activeTab.url) {
    const [queriedTab] = await browser.tabs.query({ active: true, currentWindow: true });
    activeTab = queriedTab;
  }

  if (!activeTab) {
    return;
  }

  await archivePage(activeTab.url, activeTab);
});

ensureMenu();
