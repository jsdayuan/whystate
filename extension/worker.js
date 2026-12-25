chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  const tabId = tab.id;
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        if (!document.querySelector('[data-whystate]')) return false;
        window.dispatchEvent(new Event('whystate:pick'));
        return true;
      },
    });
    await chrome.action.setBadgeText({ tabId, text: result?.result ? '' : '—' });
    await chrome.action.setTitle({
      tabId,
      title: result?.result
        ? 'Pick a WhyState control'
        : 'No traced controls. Enable the WhyState Vite plugin.',
    });
  } catch (error) {
    console.warn('WhyState cannot inspect this tab', error.message);
    await chrome.action.setBadgeText({ tabId, text: '!' });
  }
});
