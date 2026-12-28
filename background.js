const WORKBENCH_URL = chrome.runtime.getURL('index.html');

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: WORKBENCH_URL });
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'open-workbench') {
    chrome.tabs.create({ url: WORKBENCH_URL });
  }
});
