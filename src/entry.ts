async function boot() {
  if (new URLSearchParams(location.search).has('classic')) {
    document.title = '喵喵抽卡';
    document.body.innerHTML = '<canvas id="stage"></canvas><div id="ui"></div>';
    await import('./style.css');
    await import('./main');
    return;
  }
  await import('./duel/app');
}
boot().catch((error) => {
  console.error(error);
  document.body.innerHTML =
    '<p>載入失敗，請確認網路連線後<a href="">重新載入</a>。</p>';
});
