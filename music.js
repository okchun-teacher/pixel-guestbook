/* 식전 노래 — 초록 게시판 안에서 유튜브 재생목록을 틀어 줌
 *  - 큰 화면(?screen): 오른쪽 칸의 초록 게시판에서 계속 이어서 재생 (끝나면 처음부터)
 *  - 휴대폰: 메뉴 "🎵 식전 노래"를 눌렀을 때만 게시판이 열리고 재생 (여러 폰이 동시에 울리지 않게)
 *  - 유튜브 규칙: 플레이어는 화면에 200×200px 이상으로 보여야 해서 숨기지 않음
 *  - 브라우저가 소리 자동재생을 막으면 "▶ 눌러서 노래 시작" 판이 떠요 (처음 한 번만 누르면 됨)
 */
(function () {
  const CFG = (window.GUESTBOOK_CONFIG || {}).music || {};
  const LIST = CFG.playlist;
  let player = null, apiReady = null, playing = false, mountedIn = null;

  function loadApi() {
    if (apiReady) return apiReady;
    apiReady = new Promise(res => {
      if (window.YT && YT.Player) return res();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
    });
    return apiReady;
  }

  function board() { return document.getElementById('musicBoard'); }
  function setTitle(t) { const e = board().querySelector('.now'); if (e) e.textContent = t ? '♪ ' + t : '♪ 노래를 불러오는 중…'; }
  function setPlayBtn() { const b = board().querySelector('[data-m=toggle]'); if (b) b.textContent = playing ? '⏸' : '▶'; }
  function showTap(on) { board().classList.toggle('blocked', !!on); }

  // 제목에서 [가사/Lyrics], (Official MV) 같은 꼬리를 떼어 짧게
  const tidy = t => String(t || '').replace(/[\[(【][^\])】]*(lyrics|가사|official|mv|audio|video|music)[^\])】]*[\])】]/ig, '').replace(/^✨[^:]*:\s*/, '').replace(/\s+(official\s+)?(mv|m\/v|audio|music video|lyrics?)\s*$/i, '').replace(/\s{2,}/g, ' ').trim();

  async function mount(where, { autoplay }) {
    if (!LIST) return;
    const b = board();
    if (mountedIn !== where) { where.append(b); mountedIn = where; }
    b.style.display = '';
    if (player) { if (autoplay) player.playVideo(); return; }
    await loadApi();
    setTitle('');
    player = new YT.Player(b.querySelector('.screen-slot'), {
      width: '100%', height: '100%',
      playerVars: { listType: 'playlist', list: LIST, autoplay: autoplay ? 1 : 0, loop: 1, playsinline: 1, rel: 0, controls: 1 },
      events: {
        onReady: e => { if (autoplay) { e.target.setVolume(80); e.target.playVideo(); } },
        onAutoplayBlocked: () => showTap(true),
        onStateChange: e => {
          playing = e.data === YT.PlayerState.PLAYING;
          if (playing) showTap(false);
          setPlayBtn();
          const d = e.target.getVideoData && e.target.getVideoData();
          if (d && d.title) setTitle(tidy(d.title));
          window.dispatchEvent(new CustomEvent('music-state', { detail: { playing } }));
        },
        onError: e => { try { e.target.nextVideo(); } catch (_) { } }   // 다른 사이트 재생이 막힌 곡은 건너뜀
      }
    });
  }

  function wire() {
    const b = board(); if (!b) return;
    b.addEventListener('click', ev => {
      const m = ev.target.closest('[data-m]'); if (!m || !player) return;
      const k = m.dataset.m;
      if (k === 'toggle') playing ? player.pauseVideo() : player.playVideo();
      if (k === 'next') player.nextVideo();
      if (k === 'prev') player.previousVideo();
      if (k === 'tap') { showTap(false); player.playVideo(); }
    });
  }

  window.Music = {
    enabled: !!LIST,
    mount,
    pause() { if (player && player.pauseVideo) player.pauseVideo(); },
    isPlaying: () => playing,
    init() { wire(); }
  };
})();
