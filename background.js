const DICTIONARY = {
  menuId: "naver-dic-english-search",
  menuTitle: "네이버 영어사전에서 '%s' 열기",
  root: "https://en.dict.naver.com",
  languageCode: "enko",
  searchPath: "/api3/enko/search"
};

function createContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.runtime.lastError;
    chrome.contextMenus.create({
      id: DICTIONARY.menuId,
      title: DICTIONARY.menuTitle,
      contexts: ["selection"]
    });
  });
}

chrome.runtime.onInstalled.addListener(createContextMenu);
chrome.runtime.onStartup.addListener(createContextMenu);

async function findDirectEntryUrl(selectedText) {
  const searchUrl = `${DICTIONARY.root}${DICTIONARY.searchPath}?query=${encodeURIComponent(selectedText)}`;
  const entryPattern = /^#\/entry\/enko\/([a-f0-9-]+)$/i;

  try {
    const response = await fetch(searchUrl, {
      method: "GET",
      credentials: "include",
      headers: { "Accept": "application/json" }
    });

    if (!response.ok) {
      throw new Error(`Naver returned HTTP ${response.status}`);
    }

    const data = await response.json();
    const items = data?.searchResultMap?.searchResultListMap?.WORD?.items;
    if (!Array.isArray(items) || items.length === 0) return null;

    const exactItems = items.filter(item => item?.matchType === "exact:entry");
    const orderedItems = [...exactItems, ...items.filter(item => item?.matchType !== "exact:entry")];

    for (const item of orderedItems) {
      const destination = item?.destinationLink;
      if (typeof destination === "string" && entryPattern.test(destination)) {
        return `${DICTIONARY.root}/${destination}`;
      }

      const entryId = item?.entryId;
      if (typeof entryId === "string" && /^[a-f0-9-]{8,}$/i.test(entryId)) {
        return `${DICTIONARY.root}/#/entry/enko/${entryId}`;
      }
    }
  } catch (error) {
    console.warn("Naver-dic-English: direct lookup failed; opening search results.", error);
  }

  return null;
}

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== DICTIONARY.menuId) return;

  const selectedText = (info.selectionText || "").trim();
  if (!selectedText) return;

  const fallbackUrl = `${DICTIONARY.root}/#/search?query=${encodeURIComponent(selectedText)}`;
  const directUrl = await findDirectEntryUrl(selectedText);
  await chrome.tabs.create({ url: directUrl || fallbackUrl });
});
