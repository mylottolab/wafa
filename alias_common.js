/* =====================================================================
   Alias Next-Gen — 공용
   2026-09-03

   ⚠ 함정 ⑧ — 화면마다 supabase-js 클라이언트를 새로 만들지 마세요.
     여기서 한 번만 만듭니다. 화면에서는 AL.sb 를 쓰세요.

   ⚠ 함정 ⑲ — 이 파일을 고치면 이걸 부르는 화면들의 ?v= 도 함께 올려야 합니다.
     Ctrl+Shift+R 로도 안 바뀝니다. 지금 부르는 화면:
       alias_auth.html · alias_contacts.html · alias_link.html
       alias_calls.html · alias_me.html
       alias_invite.html · alias_join.html
     일곱 장입니다. 하나라도 빠뜨리면 그 화면만 옛 파일을 씁니다.
   ===================================================================== */

window.AL = window.AL || {};

/* 🔴 2026-11-19 와파 아이폰 — 번호판 · 다이얼을 누를 때 화면이 위아래로 출렁이거나(고무줄 스크롤) 옆으로 밀리지 않게.
   두 번 톡 눌러 확대되는 것도 막습니다(번호를 빨리 누를 때). */
/* 🌱 2026-12-27 중고폰 부활 — 한국어 · 영어 말고 다른 언어(14개)를 고른 분은 와파 화면 안내문을 그 언어로(up/tr.js) */
(function(){
  try {
    var L = localStorage.getItem('upr_lang');
    if (['ja','zh-Hans','zh-Hant','es','fr','de','pt','ru','ar','hi','vi','th','id','it'].indexOf(L) < 0 || location.pathname.indexOf('/up/') === 0) return;
    if (localStorage.getItem('alias_lang_v1') === 'kr') { localStorage.setItem('upr_lang', 'ko'); return; }   /* 와파 화면에서 「한」을 누른 분 → 한국어로 */
    localStorage.setItem('alias_lang_v1', 'en');
    /* 번역이 오기 전 영어가 잠깐 보이지 않게(최대 1.5초) — tr.js 가 바꾼 뒤 보여 줌 */
    var st = document.createElement('style'); st.textContent = 'html.upr-wait body{opacity:0!important}'; document.head.appendChild(st);
    document.documentElement.classList.add('upr-wait'); setTimeout(function(){ document.documentElement.classList.remove('upr-wait'); }, 1500);
    var s = document.createElement('script'); s.src = '/up/tr.js?v=20261227c'; document.head.appendChild(s);
  } catch (e) {}
})();

(function(){
  try {
    var st = document.createElement('style');
    st.textContent = 'html,body{overscroll-behavior:none;overflow-x:clip;max-width:100vw}button,a,[data-k],.dl-k,.bn-pad button{touch-action:manipulation}';
    (document.head || document.documentElement).appendChild(st);
    var vp = document.querySelector('meta[name=viewport]');
    if (vp && !/maximum-scale/.test(vp.content)) vp.content += ', maximum-scale=1';
    /* 🔴 2026-11-21 와파 아이폰 앱 — 앱이 이미 화면 위(시계 줄) · 아래(홈 막대) 자리를 비워 두고 화면을 그립니다.
       그런데 화면 쪽에서 그 자리를 한 번 더 비워 위아래가 두 번 비고 다이얼 아래가 잘렸습니다.
       아이폰 앱이고, 화면 높이가 폰보다 이미 줄어 있으면(앱이 비워 둔 것) 화면 쪽 여백은 빼기 */
    var ua = navigator.userAgent || '';
    var iosApp = /iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua) &&
                 ((window.webkit && window.webkit.messageHandlers) || window.Capacitor);
    if (iosApp && Math.max(screen.height, screen.width) - window.innerHeight > 40 && window.innerHeight > window.innerWidth) {
      document.documentElement.classList.add('wf-inset');
      st.textContent += 'html.wf-inset .app{padding-top:8px!important;padding-bottom:0!important}' +
        'html.wf-inset .wf{padding-top:14px!important;padding-bottom:40px!important}' +
        'html.wf-inset .sheet>div{padding-bottom:20px!important}' +
        'html.wf-inset .toast{bottom:24px!important}';
    }
  } catch (e) {}
})();

/* ── 접속 ─────────────────────────────────────────────────────────
   🔴 열쇠는 alias_config.js 에 있습니다. 여기에는 없습니다.
      이 파일을 새로 받으셔도 alias_config.js 는 그대로 두시면 됩니다.
      전에는 여기 있어서, 파일을 바꿀 때마다 열쇠를 다시 넣어야 했습니다.
      그 과정에서 열쇠가 두 줄로 나뉘어 화면이 통째로 비는 일이 세 번 있었습니다.

   ⚠ alias_config.js 가 alias_common.js 보다 먼저 실려야 합니다.
------------------------------------------------------------------ */
if (!window.AL || !AL.SUPABASE_URL) {
  document.addEventListener('DOMContentLoaded', function(){
    document.body.innerHTML =
      '<div style="padding:26px;font-family:system-ui,sans-serif;line-height:1.8;' +
      'color:#DDE5F0;background:#0E1621;min-height:100vh">' +
      '<b style="font-size:17px">alias_config.js 를 못 읽었습니다.</b><br><br>' +
      '이 파일이 alias_common.js 보다 먼저 실려야 합니다.<br>' +
      '저장소에 alias_config.js 가 있는지 확인하세요.</div>';
  });
}

/* 열쇠가 제대로 들어갔는지 봅니다.
   ⚠ 한글이 섞이면 Supabase 가 헤더에 실을 때
     "String contains non ISO-8859-1 code point" 라는 엉뚱한 말이 나옵니다. */
AL.keyProblem = null;
if (!AL.SUPABASE_ANON || AL.SUPABASE_ANON.indexOf('PASTE_') === 0) {
  AL.keyProblem = 'alias_config.js 의 AL.SUPABASE_ANON 이 비어 있습니다.\nSupabase → Settings → API Keys 에서 anon 열쇠를 넣으세요.';
} else if (!/^[\x20-\x7E]+$/.test(AL.SUPABASE_ANON)) {
  AL.keyProblem = 'alias_config.js 의 AL.SUPABASE_ANON 에 영문·숫자가 아닌 글자가 있습니다.\neyJ 로 시작하는 열쇠인지 확인하세요.';
}

AL.sb = window.supabase.createClient(
  AL.SUPABASE_URL || 'https://placeholder.supabase.co',
  AL.keyProblem ? 'placeholder' : AL.SUPABASE_ANON
);
try { setTimeout(function(){ AL.sb.rpc('weave_log_access', { p_app: 'wafa', p_dev: (function(){ try { var k = 'weave_dev', v = localStorage.getItem(k); if (!v) { v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('d' + Date.now().toString(36) + Math.random().toString(36).slice(2)); localStorage.setItem(k, v); } return v; } catch (e) { return null; } })() }).then(function(){}, function(){}); }, 2500); } catch (e) {}   /* 🛡 접속 기록(3개월 보관) — weave_safety.sql */

/* ── 문구 ─────────────────────────────────────────────────────────
   ⚠ 함정 ⑱ — 한쪽 사전에만 넣으면 undefined 가 되어 빈 글자가 됩니다.
     t() 는 문구가 없으면 [[열쇠이름]] 을 그대로 보여줍니다.
     화면에 대괄호가 보이면 여기에 빠진 것입니다.
------------------------------------------------------------------ */
AL.STR = {
  /* 공통 */
  appName:    { kr:'와파', en:'WAFA' },
  save:       { kr:'저장', en:'Save' },
  close:      { kr:'닫기', en:'Close' },
  copy:       { kr:'복사', en:'Copy' },
  copied:     { kr:'복사했습니다', en:'Copied' },
  signOut:    { kr:'로그아웃', en:'Sign out' },
  errGeneric: { kr:'문제가 생겼습니다: {msg}', en:'Something went wrong: {msg}' },
  errNoRows:  { kr:'저장이 반영되지 않았습니다. 권한 문제일 수 있습니다.',
                en:'Nothing was saved. This may be a permissions problem.' },

  /* 어디서나 돌아가는 길 */
  goHome:     { kr:'연락처', en:'Contacts' },
  goMe:       { kr:'나 ⚙️', en:'You ⚙️' },   // 🔴 2026-10-19 설정이 여기 있다는 표시
  /* 🔴 2026-09-16 — 로그아웃하면 이 폰으로 전화를 못 받습니다.

     기기 번호는 계정이 아니라 **폰에 붙습니다**(함정 96). 폰 하나는
     한 계정의 전화만 받습니다. 다른 계정으로 로그인하면 그 계정으로
     넘어가고, 옛 계정은 못 받게 됩니다.

     ⚠ 이걸 안 알리면 손님은 **전화가 안 오는 줄도 모릅니다.**
       상대는 계속 걸고, 손님은 왜 연락이 없나 싶습니다.
       기능을 막는 게 아니라 알려드리는 것입니다. */
  outAsk:     { kr:'로그아웃 하시겠습니까?\n\n⚠ 로그아웃하면 이 폰으로 전화를 받을 수 없습니다. 다시 로그인하시면 그대로 받습니다.\n\n다시 들어오시려면 아이디와 비밀번호가 필요합니다.',
                en:'Sign out?\nYou will need your ID and password to return.' },

  /* 하단 탭 */
  navContacts: { kr:'연락처', en:'Contacts' },
  navCalls:    { kr:'통화기록', en:'Calls' },
  navMe:       { kr:'나 ⚙️', en:'You ⚙️' },   // 🔴 2026-10-19 아래 탭 — 설정이 여기 있다는 표시

  /* 더하기 시트 */
  addInvite:   { kr:'초대 보내기', en:'Send an invite' },
  addInviteSub:{ kr:'코드를 만들어 상대에게 건넵니다', en:'Create a code and hand it over' },
  addJoin:     { kr:'초대 받기', en:'Accept an invite' },
  addJoinSub:  { kr:'받은 코드를 넣습니다', en:'Enter a code you received' },

  /* 통화기록 */
  callsTitle:  { kr:'통화기록', en:'Calls' },
  callsEmpty:  { kr:'아직 통화가 없습니다.\n연락처에서 사람을 눌러 전화를 걸어 보세요.',
                 en:'No calls yet.\nTap someone in Contacts to call them.' },
  /* 나 */
  meTitle:     { kr:'나 ⚙️ 설정', en:'You ⚙️ Settings' },
  meAliases:   { kr:'내 별칭', en:'Your aliases' },
  meAccount:   { kr:'계정', en:'Account' },
  meAccountId: { kr:'계정 번호', en:'Account ID' },

  /* 언어 */
  lgTitle:     { kr:'언어', en:'Language' },
  lgAuto:      { kr:'기기 설정', en:'System' },
  lgKr:        { kr:'한국어', en:'Korean' },
  lgEn:        { kr:'English', en:'English' },
  lgNote:      { kr:'폰과 PC에서 같은 언어로 보입니다.', en:'Applies on every device you sign in to.' },

  /* 화면 제목 · 손이 닿는 곳 이름 */
  ttAuth:      { kr:'부름', en:'Burum' },
  ttContacts:  { kr:'연락처 — 부름', en:'Contacts — Burum' },
  ttCalls:     { kr:'통화기록 — 부름', en:'Calls — Burum' },
  ttMe:        { kr:'나 — 부름', en:'You — Burum' },
  ttChat:      { kr:'대화 — 부름', en:'Chat — Burum' },
  ttLink:      { kr:'관계 — 부름', en:'Relationship — Burum' },
  ttInvite:    { kr:'초대 보내기 — 부름', en:'Send invite — Burum' },
  ttJoin:      { kr:'초대 받기 — 부름', en:'Accept invite — Burum' },
  ariaBack:    { kr:'뒤로', en:'Back' },
  ariaCall:    { kr:'통화', en:'Call' },
  ariaSend:    { kr:'보내기', en:'Send' },
  ariaAdd:     { kr:'연락처 늘리기', en:'Add a contact' },
  ariaMore:    { kr:'더보기', en:'More' },

  /* 모양 */
  thTitle:     { kr:'모양', en:'Appearance' },
  thMode:      { kr:'밝기', en:'Brightness' },
  thDark:      { kr:'야간', en:'Dark' },
  thLight:     { kr:'주간', en:'Light' },
  thAuto:      { kr:'기기 설정', en:'System' },
  thColor:     { kr:'색', en:'Colour' },
  thMidnight:  { kr:'밤바다', en:'Midnight' },
  thPaper:     { kr:'종이', en:'Paper' },
  thForest:    { kr:'숲', en:'Forest' },
  thDusk:      { kr:'노을', en:'Dusk' },
  thInk:       { kr:'먹', en:'Ink' },
  thPitch:     { kr:'칠흑', en:'Pitch' },
  thAbyss:     { kr:'심해', en:'Abyss' },
  thMidnite:   { kr:'자정', en:'Midnight' },
  thCharcoal:  { kr:'숯', en:'Charcoal' },
  thBluegrey:  { kr:'청회', en:'Bluegrey' },
  thSage:      { kr:'풀빛', en:'Sage' },
  thSand:      { kr:'모래', en:'Sand' },
  thClay:      { kr:'황토', en:'Clay' },
  thBluegrey2: { kr:'진한 청회', en:'Deep bluegrey' },
  thSage2:     { kr:'진한 풀빛', en:'Deep sage' },
  thBubble:    { kr:'말풍선', en:'Bubbles' },
  thRound:     { kr:'둥근', en:'Round' },
  thSquare:    { kr:'각진', en:'Square' },
  thTail:      { kr:'꼬리', en:'Tailed' },
  thOutline:   { kr:'테두리만', en:'Outline' },
  thScene:     { kr:'배경', en:'Scene' },
  thNone:      { kr:'없음', en:'None' },
  thSnow:      { kr:'눈', en:'Snow' },
  thRain:      { kr:'비', en:'Rain' },
  thPetals:    { kr:'벚꽃', en:'Petals' },
  thStars:     { kr:'별', en:'Stars' },
  thSceneNote: { kr:'움직이는 배경은 배터리를 조금 더 씁니다.',
                 en:'Moving scenes use a little more battery.' },
  thSample1:   { kr:'이렇게 보입니다', en:'This is how it looks' },
  thSample2:   { kr:'네, 좋네요', en:'Nice' },
  thThisChat:  { kr:'이 대화방 모양', en:'This conversation' },
  thFollowMine:{ kr:'내 기본 따르기', en:'Use my default' },
  thPickHere:  { kr:'이 방만 다르게', en:'Set for this one' },
  thUsingMine: { kr:'내 기본을 따릅니다', en:'Following your default' },
  thPerChatNote:{ kr:'거래처 방은 차분하게, 가까운 사이는 화사하게.\n비워두면 내 기본을 따릅니다.',
                  en:'Calm for work, warm for close friends.\nLeave blank to follow your default.' },
  thSaved:     { kr:'바꿨습니다.', en:'Saved.' },

  /* 여럿이 모이는 방 */
  grNew:      { kr:'여럿이 모이는 방', en:'Group room' },
  grNewD:     { kr:'네 명까지 함께 이야기하고 통화합니다.',
                en:'Up to four people can talk and call together.' },
  grMake:     { kr:'방 만들기', en:'Create room' },
  grName:     { kr:'방 이름', en:'Room name' },
  grNamePh:   { kr:'예: 골프모임', en:'e.g. Golf crew' },
  grMyFace:   { kr:'이 방에서 쓸 내 별칭', en:'Your alias in this room' },
  grInvite:   { kr:'사람 부르기', en:'Invite people' },
  grInviteD:  { kr:'부를 사람마다 초대를 하나씩 만드세요.\n한 장에 한 사람입니다.',
                en:'Make one invite for each person.\nOne invite, one person.' },
  grAdd:      { kr:'이 방에 부르기', en:'Invite to this room' },
  grAddMore:  { kr:'다음 사람 부르기', en:'Invite the next person' },
  grNth:      { kr:'{n}번째 초대', en:'Invite {n}' },
  grOneEach:  { kr:'한 장에 한 사람입니다.\n다음 분을 부르시려면 아래 단추를 다시 누르세요.',
                en:'One invite, one person.\nPress the button again for the next person.' },
  grPending:  { kr:'아직 안 쓴 초대 {n}장', en:'{n} invites not used yet' },
  grRoomLeft: { kr:'{n}명 더 부를 수 있습니다', en:'You can invite {n} more' },
  grPromote:  { kr:'여럿이 쓰는 방으로 바꾸기', en:'Turn into a group room' },
  grPromoteD: { kr:'이 대화에 사람을 더 부를 수 있게 됩니다.\n지금까지의 대화는 그대로 남습니다.',
                en:'You will be able to invite more people.\nPast messages stay as they are.' },
  grLockedNo: { kr:'잠긴 대화는 여럿이 쓰는 방으로 바꿀 수 없습니다.\n새 사람이 지난 대화를 읽을 수 없기 때문입니다.\n새 방을 만들어주세요.',
                en:'A locked conversation cannot become a group room.\nNew members could not read past messages.\nPlease create a new room instead.' },
  grLeave:    { kr:'방에서 나가기', en:'Leave room' },
  grLeaveAsk: { kr:'이 방에서 나가시겠습니까?\n나가면 대화가 보이지 않습니다.',
                en:'Leave this room?\nYou will no longer see the messages.' },
  grFull:     { kr:'이 방은 네 명까지입니다.', en:'This room holds up to four.' },
  grPeople:   { kr:'{n}명', en:'{n} people' },
  grRoom:     { kr:'방', en:'Room' },
  grGoRoom:   { kr:'방으로 들어가기', en:'Go to the room' },
  grJoinRoom: { kr:'이 방에 들어가기', en:'Join this room' },
  grJoinAs:   { kr:'이 방에서 쓸 내 별칭', en:'Your alias in this room' },
  grNoName:   { kr:'이름 없는 방', en:'Untitled room' },
  grJoined:   { kr:'{who} 님이 들어왔습니다.', en:'{who} joined.' },
  grLeft:     { kr:'{who} 님이 나갔습니다.', en:'{who} left.' },

  /* 방을 어떻게 쓸까 — 모인 사람들이 정합니다 */
  rmAsk:      { kr:'이 방을 어떻게 쓸까요?', en:'How will you use this room?' },
  rmAskNote:  { kr:'한 번 정하면 바꾸기 어렵습니다.\n함께 계신 분들과 정하세요.',
                en:'Hard to change later.\nDecide together with everyone here.' },
  rmOpen:     { kr:'그냥 쓰기', en:'Use it openly' },
  rmOpenD:    { kr:'빠르고 편합니다. 검색도 잘 됩니다.\n대화가 저희 서버에 남습니다.',
                en:'Fast and easy, search works well.\nMessages are stored on our server.' },
  rmLock:     { kr:'잠그고 쓰기', en:'Lock it' },
  rmLockD:    { kr:'각자 복구 코드를 넣어야 합니다.\n저희 서버도 읽을 수 없게 됩니다.',
                en:'Everyone enters their recovery code.\nEven our server cannot read it.' },
  rmCallSafe: { kr:'통화는 어느 쪽이든 안전합니다.\n서버를 거치지 않고 서로 직접 이어집니다.',
                en:'Calls are safe either way.\nThey connect directly, never through our server.' },
  rmWaiting:  { kr:'기다리는 중', en:'Waiting' },
  rmAgreed:   { kr:'넣었습니다', en:'Entered' },
  rmDeclined: { kr:'안 넣었습니다', en:'Declined' },
  rmMe:       { kr:'나', en:'You' },
  rmMyTurn:   { kr:'내 복구 코드 넣기', en:'Enter my recovery code' },
  rmSealed:   { kr:'잠겼습니다. 이제 대화하실 수 있습니다.',
                en:'Locked. You can start talking now.' },
  rmBlocked:  { kr:'이 방은 잠그기로 했습니다.\n복구 코드를 넣으셔야 들어오실 수 있습니다.',
                en:'This room is locked.\nEnter your recovery code to join.' },
  rmBlockedD: { kr:'넣지 않으시면 대화가 보이지 않습니다.\n나중에 넣으셔도 됩니다.',
                en:'Without it you will not see the messages.\nYou can do this later.' },
  rmDecline:  { kr:'안 넣겠습니다', en:'Not now' },
  rmMembers:  { kr:'{n}명', en:'{n} people' },
  rmRoomName: { kr:'방 이름', en:'Room name' },
  rmFull:     { kr:'이 방은 4명까지입니다.', en:'This room holds up to 4 people.' },
  rmWhyFour:  { kr:'통화를 서버 없이 서로 직접 잇기 때문입니다.\n다섯 명이 되면 기기가 못 버팁니다.',
                en:'Calls connect directly without a server.\nFive or more is too much for phones.' },

  /* 암호화 */
  ecTitle:    { kr:'대화 잠그기', en:'Encryption' },
  ecNote:     { kr:'잠그면 서버도 못 읽습니다.\n복구 코드가 있어야 열립니다.',
                en:'Once locked, even our server cannot read it.\nOnly your recovery code opens it.' },
  ecOn:       { kr:'잠김', en:'Locked' },
  ecOff:      { kr:'안 잠김', en:'Not locked' },
  ecTurnOn:   { kr:'이 대화 잠그기', en:'Lock this conversation' },
  ecSetup:    { kr:'열쇠 만들기', en:'Set up your key' },
  ecSetupD:   { kr:'복구 코드로 열쇠를 만듭니다.\n기기를 바꿔도 복구 코드만 있으면 지난 대화를 읽을 수 있습니다.',
                en:'Your recovery code makes the key.\nWith it you can read past messages on any device.' },
  ecAskCode:  { kr:'복구 코드', en:'Recovery code' },
  ecCodeHint: { kr:'가입할 때 받으신 그 코드입니다.', en:'The code you saved when you signed up.' },
  ecUnlock:   { kr:'열기', en:'Unlock' },
  ecLocked:   { kr:'잠긴 대화입니다', en:'This conversation is locked' },
  ecNeedCode: { kr:'복구 코드를 넣으시면 읽을 수 있습니다.',
                en:'Enter your recovery code to read it.' },
  ecWrong:    { kr:'복구 코드가 맞지 않습니다.', en:'That recovery code does not match.' },
  ecReady:    { kr:'열었습니다.', en:'Unlocked.' },
  ecPeerNoKey:{ kr:'상대가 아직 열쇠를 만들지 않았습니다.\n상대가 한 번 들어와야 잠글 수 있습니다.',
                en:'They have not set up a key yet.\nThey need to open the app once first.' },
  ecCantRead: { kr:'잠긴 메시지', en:'Locked message' },
  ecMadeKey:  { kr:'열쇠를 만들었습니다.', en:'Your key is ready.' },
  ecKeyNote:  { kr:'⚠ 복구 코드를 잃으면 잠긴 대화를 영영 못 읽습니다.',
                en:'⚠ If you lose your recovery code, locked messages are gone for good.' },
  ecWorking:  { kr:'열쇠를 만드는 중…', en:'Making your key…' },

  /* 데이터 — 아는 게 안심입니다 */
  dtTitle:    { kr:'데이터', en:'Data' },
  dtNote:     { kr:'이 앱은 통신사 음성통화가 아니라 데이터를 씁니다.\n음성은 1분에 약 0.5MB, 영상은 약 15MB 입니다.',
                en:'This app uses mobile data, not carrier voice minutes.\nVoice is about 0.5MB a minute; video about 15MB.' },
  dtUsed30:   { kr:'최근 30일', en:'Last 30 days' },
  dtCalls:    { kr:'통화 {n}건 · {dur}', en:'{n} calls · {dur}' },
  dtMedia:    { kr:'사진·파일 {n}건', en:'{n} photos and files' },
  dtTotal:    { kr:'모두 {size}', en:'{size} total' },
  dtNone:     { kr:'아직 쓴 것이 없습니다.', en:'Nothing used yet.' },
  dtSave:     { kr:'데이터 아끼기', en:'Save data' },
  dtVideoWifi:{ kr:'영상통화는 와이파이에서만', en:'Video calls on Wi-Fi only' },
  dtVideoWifiD:{ kr:'영상은 음성의 30배를 씁니다. 1시간에 약 900MB.',
                 en:'Video uses 30x more than voice — about 900MB an hour.' },
  dtLowRate:  { kr:'음질 낮추기', en:'Lower call quality' },
  dtLowRateD: { kr:'데이터를 절반으로 줄입니다. 통화는 조금 거칠어집니다.',
                en:'Halves the data. Calls sound a little rougher.' },
  dtMediaWifi:{ kr:'사진·파일은 와이파이에서만', en:'Photos and files on Wi-Fi only' },
  dtMediaWifiD:{ kr:'큰 파일을 이동통신으로 올리지 않습니다.',
                 en:'Large files will not upload over mobile data.' },
  dtWarn:     { kr:'많이 쓰면 알려주기', en:'Warn me at' },
  dtWarnD:    { kr:'최근 30일 사용량이 이만큼을 넘으면 알려드립니다.',
                en:'Tells you when the last 30 days go over this.' },
  dtWarnOff:  { kr:'안 알림', en:'Off' },
  dtOverWarn: { kr:'최근 30일 데이터를 {used} 썼습니다.\n와이파이를 쓰시거나 설정에서 아끼기를 켜보세요.',
                en:'You have used {used} in the last 30 days.\nTry Wi-Fi, or turn on data saving in settings.' },
  dtNoWifi:   { kr:'지금 와이파이가 아닙니다.\n설정에서 "영상통화는 와이파이에서만" 을 끄시면 걸 수 있습니다.',
                en:'You are not on Wi-Fi right now.\nTurn off "Video calls on Wi-Fi only" in settings to continue.' },
  dtNoWifiMedia:{ kr:'지금 와이파이가 아닙니다.\n설정에서 "사진·파일은 와이파이에서만" 을 끄시면 보낼 수 있습니다.',
                  en:'You are not on Wi-Fi right now.\nTurn off "Photos and files on Wi-Fi only" to continue.' },
  dtThisCall: { kr:'이번 통화 {size}', en:'{size} this call' },

  /* 알림 */
  prefTitle:   { kr:'알림', en:'Notifications' },
  prefSound:   { kr:'소리', en:'Sound' },
  prefVibrate: { kr:'진동', en:'Vibration' },
  prefOn:      { kr:'켬', en:'On' },
  prefOff:     { kr:'끔', en:'Off' },
  prefNote:    { kr:'다른 화면을 보고 있을 때 새 메시지를 알려줍니다.\n소리는 화면을 한 번 누른 뒤부터 납니다(브라우저 규칙).',
                 en:'Alerts you to new messages while you are on another screen.\nSound starts working after your first tap (browser rule).' },
  newHere:     { kr:'여기부터 새 메시지', en:'New messages' },

  /* 파일 */
  mdAttach:    { kr:'파일 붙이기', en:'Attach' },
  mdPhoto:     { kr:'사진 · 영상', en:'Photo or video' },
  /* 🔴 2026-09-27 — 바로 찍어 올리기. 첨부 메뉴에만 씁니다.
     ⚠ mdPhoto 는 대화 목록의 "사진 · 영상" 미리보기에도 쓰여서 그대로 둡니다. */
  mdShootPhoto: { kr:'📷 사진 찍기', en:'📷 Take a photo' },
  mdShootVideo: { kr:'🎥 영상 찍기 (30초 안쪽)', en:'🎥 Record a video (under 30s)' },
  mdFromAlbum:  { kr:'🖼 사진 · 영상 (앨범에서)', en:'🖼 Photo or video (from album)' },
  mdFile:      { kr:'문서', en:'Document' },
  mdCompress:  { kr:'사진 줄이는 중…', en:'Shrinking photo…' },
  mdUploading: { kr:'올리는 중…', en:'Uploading…' },
  mdTooBig:    { kr:'파일이 너무 큽니다. {max} 까지 보낼 수 있습니다.',
                 en:'That file is too large. The limit is {max}.' },
  mdFailed:    { kr:'파일을 올리지 못했습니다: {msg}', en:'Upload failed: {msg}' },
  mdDownload:  { kr:'내려받기', en:'Download' },
  mdZoomHint:  { kr:'두 번 누르거나 손가락 두 개로 확대해보세요',
                 en:'Double-tap or pinch to zoom' },
  mdOpenFile:  { kr:'열기', en:'Open' },
  mdVideo:     { kr:'영상', en:'Video' },
  mdGone:      { kr:'파일을 찾을 수 없습니다', en:'File not found' },

  /* 여럿이 하는 통화 */
  gcTitle:    { kr:'함께 통화', en:'Group call' },
  gcJoin:     { kr:'통화에 들어가기', en:'Join the call' },
  gcStart:    { kr:'함께 통화 걸기', en:'Start a group call' },
  gcLive:     { kr:'지금 {n}명이 통화 중', en:'{n} on a call now' },
  gcConnecting:{ kr:'잇는 중…', en:'Connecting…' },
  gcAlone:    { kr:'아직 혼자입니다. 기다리는 중…', en:'Just you so far. Waiting…' },
  gcInCall:   { kr:'통화 중 · {n}명', en:'On a call · {n}' },
  gcLeave:    { kr:'나가기', en:'Leave' },
  gcNoMedia:  { kr:'마이크를 쓸 수 없습니다. 브라우저 설정을 확인해주세요.',
                en:'Microphone unavailable. Check your browser settings.' },
  gcMeshNote: { kr:'서로 직접 이어집니다. 서버를 거치지 않습니다.\n네 명까지 함께할 수 있습니다.',
                en:'You connect directly to each other, never through our server.\nUp to four people.' },
  gcDataNote: { kr:'사람이 늘수록 데이터를 더 씁니다.\n네 명이면 음성 기준 1분에 약 1.5MB 입니다.',
                en:'More people means more data.\nWith four, voice uses about 1.5MB a minute.' },
  gcWaiting:  { kr:'잇는 중', en:'Connecting' },
  gcOn:       { kr:'이어짐', en:'Connected' },
  gcLeft:     { kr:'나감', en:'Left' },

  /* 통화 */
  clVoice:    { kr:'음성통화', en:'Voice call' },
  clVideo:    { kr:'영상통화', en:'Video call' },
  clCalling:  { kr:'전화 거는 중…', en:'Calling…' },
  clRinging:  { kr:'전화가 왔습니다', en:'Incoming call' },
  clConnected:{ kr:'통화 중', en:'Connected' },
  clEnded:    { kr:'통화가 끝났습니다', en:'Call ended' },
  /* 🔴 2026-09-12 고침 — 거절과 부재중은 다른 일입니다.

     한국어 글씨가 "상대가 받지 않았습니다" 로 돼 있었습니다. 영어는
     "They declined" 인데 한국어만 뭉뚱그려져 있었습니다.

     손님에게 이 둘은 아주 다릅니다.
       부재중 — 상대가 못 봤습니다. 다시 걸어볼 만합니다.
       거절   — 상대가 지금은 안 받겠다고 했습니다. 다시 걸면 실례입니다. */
  clDeclined: { kr:'상대가 거절했습니다', en:'They declined' },
  clNoAnswer: { kr:'받지 않았습니다', en:'No answer' },
  clRejected: { kr:'거절함', en:'Declined' },
  clFailed:   { kr:'연결하지 못했습니다', en:'Could not connect' },
  clNoMedia:  { kr:'마이크를 쓸 수 없습니다. 브라우저 설정을 확인해주세요.',
                en:'Microphone unavailable. Check your browser settings.' },
  clIAm:      { kr:'나는 지금 {face}입니다', en:'You are {face}' },
  clAnswerAs: { kr:'{face}(으)로 받습니다', en:'Answering as {face}' },
  clAnswer:   { kr:'받기', en:'Answer' },
  clDecline:  { kr:'거절', en:'Decline' },

  /* 🔴 2026-09-12 신설 — 영상통화

     이 제품은 "내가 누구인지 안 밝히고 만나는" 앱입니다. 그런데 얼굴은
     세상에서 가장 확실한 신분증입니다. 그래서 영상은 **늘 한 번 더 묻고,
     카메라를 안 켜고도 받을 수 있게** 합니다. */
  clVideoCall:  { kr:'📹 영상으로 걸기', en:'📹 Video call' },
  clVoiceCall:  { kr:'☏ 전화 걸기', en:'☏ Voice call' },
  clVideoIn:    { kr:'영상통화가 왔습니다', en:'Incoming video call' },
  clAnsVideo:   { kr:'영상으로 받기', en:'Answer with video' },
  clAnsAudio:   { kr:'카메라 끄고 받기', en:'Answer without camera' },
  clFaceWarn:   { kr:'받으면 내 얼굴이 상대에게 보입니다',
                  en:'They will see your camera if you answer' },
  clNoCamNote:  { kr:'카메라를 켜지 않고 받았습니다. 상대 얼굴만 보입니다.',
                  en:'Answered without camera. You can see them only.' },
  clCamOff:     { kr:'카메라 끄기', en:'Turn camera off' },
  clCamOn:      { kr:'카메라 켜기', en:'Turn camera on' },
  clCamFlip:    { kr:'앞뒤 전환', en:'Flip camera' },
  clSendingVid: { kr:'내 카메라가 나가는 중입니다', en:'Your camera is on' },
  clHangup:   { kr:'끊기', en:'End' },
  clMute:     { kr:'음소거', en:'Mute' },
  clUnmute:   { kr:'음소거 해제', en:'Unmute' },
  clMode:     { kr:'통화 방식', en:'Call mode' },
  clNormal:   { kr:'일반통화', en:'Normal' },
  clSecret:   { kr:'비밀통화', en:'Private' },
  clSecretD:  { kr:'서버도 못 듣습니다. 통역은 안 됩니다.',
                en:'Even the server cannot hear. No translation.' },
  clTranslate:{ kr:'통역통화', en:'Translated' },
  clTranslateD:{ kr:'서버가 듣고 자막을 붙입니다. 곧 붙습니다.',
                 en:'The server listens and adds subtitles. Coming soon.' },
  clNormalD:  { kr:'저장하지 않습니다.', en:'Nothing is stored.' },
  clHistory:  { kr:'통화기록', en:'Calls' },
  clLogOut:   { kr:'통화 {dur}', en:'Call {dur}' },
  clLogIn:    { kr:'통화 {dur}', en:'Call {dur}' },
  clLogMissed:{ kr:'부재중 전화', en:'Missed call' },
  clLogDeclined:{ kr:'받지 않음', en:'Declined' },
  clLogFailed:{ kr:'연결 실패', en:'Call failed' },
  clLogAs:    { kr:'{face}(으)로', en:'as {face}' },
  clCallBack: { kr:'다시 걸기', en:'Call back' },
  clTapSound: { kr:'눌러서 소리 켜기', en:'Tap to enable sound' },
  clOut:      { kr:'걸음', en:'Outgoing' },
  clIn:       { kr:'받음', en:'Incoming' },
  clMissed:   { kr:'부재중', en:'Missed' },
  clDur:      { kr:'{n}', en:'{n}' },
  clByFace:   { kr:'별칭별로 묶기', en:'Group by alias' },
  clSoonNote: { kr:'휴대폰 앱에서는 잠금화면에서도 전화를 받을 수 있어요.\n알림을 허락해 두세요.',
                en:'In the phone app, calls ring on the lock screen too.\nPlease allow notifications.' },

  /* 메뉴판 — 이 관계에서 무엇을 쓸지 */
  mnTitle:    { kr:'이 대화방에서 쓸 것', en:'Features here' },
  mnNote:     { kr:'관계마다 쓰는 것이 다릅니다.\n거래처 방에 기념일이 뜨면 어색하니까요.\n끈 기능은 화면에서 사라질 뿐, 지난 기록은 남습니다.',
                en:'Different relationships need different things.\nMilestones look odd in a work chat.\nTurning one off only hides it; past records stay.' },
  mnPreset:   { kr:'한 번에 고르기', en:'Quick set' },
  mnPersonal: { kr:'가까운 사이', en:'Personal' },
  mnWork:     { kr:'업무', en:'Work' },
  mnPro:      { kr:'전문 상담', en:'Professional' },
  mnCustom:   { kr:'직접 고름', en:'Custom' },
  mnEach:     { kr:'하나씩 고르기', en:'Choose one by one' },
  mnOn:       { kr:'켬', en:'On' },
  mnOff:      { kr:'끔', en:'Off' },

  /* 기능 이름과 설명 — 많으면 아는 게 문제입니다. 설명이 강점이 됩니다. */
  fnGoals:      { kr:'기념일', en:'Milestones' },
  fnGoalsD:     { kr:'D-DAY · D+DAY 를 함께 셉니다. 결혼식까지, 만난 지 며칠.',
                  en:'Count down or count up together — days until, days since.' },
  fnQuestion:   { kr:'오늘의 질문', en:'Question of the day' },
  fnQuestionD:  { kr:'하루에 하나씩 같은 질문을 받습니다. 내가 답해야 상대 답이 보입니다.',
                  en:'One shared question a day. You must answer to see theirs.' },
  fnMusic:      { kr:'같이 듣기', en:'Listen together' },
  fnMusicD:     { kr:'유튜브 주소를 넣으면 양쪽이 같은 것을 봅니다.',
                  en:'Paste a YouTube link and both of you watch the same thing.' },
  fnAway:       { kr:'자리비움', en:'Away' },
  fnAwayD:      { kr:'자리를 비운 동안 상대가 말을 걸면 안내가 한 번 나갑니다.',
                  en:'While away, they get your note once when they message you.' },
  fnExpiry:     { kr:'사라지는 메시지', en:'Disappearing messages' },
  fnExpiryD:    { kr:'정한 시간이 지나면 양쪽에서 사라집니다. 매 건마다 표시됩니다.',
                  en:'Gone from both sides after a set time. Marked on every one.' },
  fnPreview:    { kr:'링크 미리보기', en:'Link previews' },
  fnPreviewD:   { kr:'주소를 보내면 제목과 그림이 함께 보입니다.',
                  en:'Links show a title and picture.' },
  fnVoice:      { kr:'음성메시지', en:'Voice messages' },
  fnVoiceD:     { kr:'눌러서 녹음하고 바로 보냅니다.', en:'Record and send in one go.' },
  fnEmoji:      { kr:'이모지', en:'Emoji' },
  fnEmojiD:     { kr:'하나만 보내면 큰 스티커로 보입니다.',
                  en:'Send just one and it becomes a big sticker.' },
  fnSearch:     { kr:'대화 검색', en:'Search' },
  fnSearchD:    { kr:'주고받은 말을 찾습니다. 즐겨찾기만 모아 볼 수도 있습니다.',
                  en:'Find what you said. Or see only what you saved.' },

  /* 목표 · 오늘의 질문 · 같이 듣기 · 자리비움 */
  glTitle:    { kr:'기념일', en:'Milestones' },
  glNone:     { kr:'아직 기념일이 없습니다.', en:'No milestones yet.' },
  glAdd:      { kr:'기념일 더하기', en:'Add a milestone' },
  glName:     { kr:'무슨 날인가요', en:'What is it' },
  glDate:     { kr:'날짜', en:'Date' },
  glSave:     { kr:'담기', en:'Add' },
  glDelete:   { kr:'지우기', en:'Remove' },
  glDminus:   { kr:'{n}일 남음', en:'{n} days to go' },
  glDplus:    { kr:'{n}일째', en:'day {n}' },
  glToday:    { kr:'오늘입니다', en:'Today' },
  glShared:   { kr:'양쪽이 함께 봅니다.', en:'Both of you see this.' },

  qTitle:     { kr:'오늘의 질문', en:'Question of the day' },
  qPlace:     { kr:'내 답', en:'Your answer' },
  qSend:      { kr:'답하기', en:'Answer' },
  qWaiting:   { kr:'상대가 아직 답하지 않았습니다.', en:'They have not answered yet.' },
  qHidden:    { kr:'내가 답해야 상대 답이 보입니다.',
                en:'Answer first to see theirs.' },
  qMine:      { kr:'내 답', en:'Yours' },
  qTheirs:    { kr:'상대 답', en:'Theirs' },
  qDone:      { kr:'오늘은 답했습니다.', en:'Answered for today.' },

  muTitle:    { kr:'같이 듣기', en:'Listen together' },
  muPlace:    { kr:'유튜브 주소', en:'YouTube link' },
  muSet:      { kr:'틀기', en:'Play' },
  muStop:     { kr:'멈추기', en:'Stop' },
  muNone:     { kr:'지금 트는 것이 없습니다.', en:'Nothing playing.' },
  muBad:      { kr:'유튜브 주소가 아닌 것 같습니다.', en:'That does not look like a YouTube link.' },
  muNote:     { kr:'한쪽이 틀면 양쪽이 같은 자리에서 듣습니다.',
                en:'When one of you plays it, both hear it from the same spot.' },
  /* 🔴 2026-09-20 — 손님이 음원을 올리지 못하게 바꿨습니다.
     muUpload · muPick · muCostNote · muOwnNote · muFull · muUsed 는
     이제 안 씁니다. 지우지 않고 둡니다 — 옛 화면이 부를 수 있습니다. */
  muUpload:   { kr:'음원 올리기', en:'Upload audio' },
  muPick2:    { kr:'곡 고르기', en:'Choose a track' },
  muPickNote: { kr:'저작권 걱정 없는 곡들입니다. 한쪽이 틀면 양쪽이 같이 듣습니다.',
                en:'Cleared tracks. When one plays it, both hear it.' },
  muNoSongs:  { kr:'아직 올라온 곡이 없습니다.', en:'No tracks yet.' },
  muOldNote:  { kr:'예전에 올리신 곡입니다. 이제 새로 올릴 수는 없습니다.',
                en:'Tracks you uploaded earlier. New uploads are no longer possible.' },

  /* 🔴 2026-09-20 — 둘이 동시에 틀면
     ⚠ 나중에 누른 쪽이 이깁니다. 그걸 **미리** 알려드려야 합니다.
       곡이 갑자기 바뀌는데 이유를 모르면 고장인 줄 압니다. */
  muRule:     { kr:'⚠ 두 분이 각자 곡을 고르면 나중에 고른 곡이 나옵니다. 서로 이야기해서 정하세요.',
                en:'⚠ If you both pick, the later pick wins. Talk it over first.' },
  muSetBy:    { kr:'{who}님이 틀었습니다', en:'{who} started this' },
  muSetByMe:  { kr:'제가 틀었습니다', en:'You started this' },
  muList:     { kr:'재생목록', en:'Playlist' },
  muListNone: { kr:'담은 곡이 없습니다.', en:'No tracks yet.' },
  muUsed:     { kr:'{n}곡 · {used} / {max}', en:'{n} tracks · {used} / {max}' },
  muCostNote: { kr:'음원은 자리를 많이 차지합니다.\n5분짜리 한 곡이 5MB 안팎이고, 쌓이면 비용이 됩니다.\n필요 없어진 곡은 지워주세요.',
                en:'Audio takes a lot of space.\nA five-minute track is around 5MB, and it adds up.\nPlease remove tracks you no longer need.' },
  muFull:     { kr:'이 대화방의 음원 자리가 찼습니다.\n{max} 까지 담을 수 있습니다. 곡을 지우고 다시 해보세요.',
                en:'This conversation is out of audio space.\nThe limit is {max}. Remove a track and try again.' },
  muUp:       { kr:'위로', en:'Up' },
  muDown:     { kr:'아래로', en:'Down' },
  muPlayThis: { kr:'틀기', en:'Play' },
  muRemove:   { kr:'빼기', en:'Remove' },
  muNext:     { kr:'다음 곡', en:'Next' },
  muYoutube:  { kr:'유튜브', en:'YouTube' },
  muYtNote:   { kr:'유튜브는 재생목록 주소를 그대로 넣으셔도 됩니다.',
                en:'You can paste a YouTube playlist link as-is.' },
  muPick:     { kr:'파일 고르기', en:'Choose a file' },
  muOwnNote:  { kr:'직접 녹음하거나 연주한 것만 올려주세요.\n남의 음원은 올리시면 안 됩니다.\n{max} 까지 · 이 대화방에서만 들립니다.',
                en:'Please upload only what you recorded or made yourself.\nDo not upload music you do not own.\nUp to {max} · heard only in this conversation.' },
  muOr:       { kr:'또는', en:'or' },
  muPlaying:  { kr:'지금 트는 것', en:'Now playing' },

  awTitle:    { kr:'자리비움', en:'Away' },
  awOn:       { kr:'자리비움 켜기', en:'Set away' },
  awOff:      { kr:'자리비움 끄기', en:'Turn off' },
  awMsg:      { kr:'남길 말', en:'Away message' },
  awPlace:    { kr:'지금 자리에 없습니다. 나중에 답하겠습니다.',
                en:'I am away right now. I will get back to you.' },
  awNote:     { kr:'자리를 비운 동안 상대가 말을 걸면 이 말이 한 번 나갑니다.',
                en:'If they message you while away, this is sent once.' },
  awNow:      { kr:'자리비움 중', en:'Away' },
  sysAway:    { kr:'[자리비움] {msg}', en:'[Away] {msg}' },

  /* 자동삭제 */
  exTitle:    { kr:'사라지는 메시지', en:'Disappearing messages' },
  exMsgOnce:  { kr:'이 메시지만', en:'Just this message' },
  exOff:      { kr:'안 사라짐', en:'Off' },
  ex5m:       { kr:'5분 뒤', en:'After 5 minutes' },
  ex1h:       { kr:'1시간 뒤', en:'After 1 hour' },
  ex1d:       { kr:'1일 뒤', en:'After 1 day' },
  ex7d:       { kr:'7일 뒤', en:'After 7 days' },
  ex30d:      { kr:'30일 뒤', en:'After 30 days' },
  exRoom:     { kr:'이 대화방 전체', en:'This whole conversation' },
  exRoomNote: { kr:'정한 시간이 지난 메시지가 양쪽에서 사라집니다.\n바꾸면 상대에게도 알려집니다. 몰래 바꿀 수 없습니다.',
                en:'Messages older than this disappear for both of you.\nChanging it tells the other person. You cannot do it quietly.' },
  exWillGo:   { kr:'{when} 사라짐', en:'gone {when}' },
  exBadge:    { kr:'{label} 사라짐', en:'gone {label}' },
  exOnNow:    { kr:'사라지는 메시지 켜짐 · {label}', en:'Disappearing on · {label}' },
  exSetTimer: { kr:'사라지는 시간', en:'Disappear after' },

  /* 알림줄 — 대화 흐름에 남는 말 */
  sysAutoDelOn:  { kr:'{who} 님이 이 대화방을 {label} 자동삭제로 바꿨습니다.',
                   en:'{who} set this conversation to auto-delete {label}.' },
  sysAutoDelOff: { kr:'{who} 님이 자동삭제를 껐습니다.',
                   en:'{who} turned auto-delete off.' },
  sysYou:        { kr:'나', en:'You' },

  /* 링크 미리보기 */
  lpOpen:     { kr:'열기', en:'Open' },

  /* 메모함 */
  kpTitle:    { kr:'내 메모함', en:'Your notes' },
  kpNote:     { kr:'나만 봅니다. 상대는 모릅니다.', en:'Only you can see this. Nobody else.' },
  kpEmpty:    { kr:'아직 저장한 것이 없습니다.', en:'Nothing saved yet.' },
  kpSave:     { kr:'메모함에 담기', en:'Save to notes' },
  kpSaved:    { kr:'메모함에 담았습니다.', en:'Saved to your notes.' },
  kpDelete:   { kr:'메모함에서 빼기', en:'Remove' },
  kpPlace:    { kr:'메모 적기', en:'Write a note' },
  kpAdd:      { kr:'담기', en:'Add' },

  /* 이모지 */
  emPopular:  { kr:'인기', en:'Popular' },
  emFaces:    { kr:'표정', en:'Faces' },
  emHands:    { kr:'손·사람', en:'People' },
  emHearts:   { kr:'마음', en:'Hearts' },
  emAnimals:  { kr:'동물', en:'Animals' },
  emNature:   { kr:'자연', en:'Nature' },
  emFood:     { kr:'음식', en:'Food' },
  emActivity: { kr:'활동', en:'Activity' },
  emObjects:  { kr:'사물', en:'Objects' },
  emCredit:   { kr:'이모지: Google Noto Emoji · CC BY 4.0',
                en:'Emoji: Google Noto Emoji · CC BY 4.0' },

  /* 음성메시지 */
  vcRecord:   { kr:'음성메시지', en:'Voice message' },
  vcRecording:{ kr:'녹음 중', en:'Recording' },
  vcStop:     { kr:'보내기', en:'Send' },
  vcCancel:   { kr:'버리기', en:'Discard' },
  vcNoSupport:{ kr:'이 브라우저에서는 녹음을 지원하지 않습니다.',
                en:'This browser cannot record audio.' },
  vcDenied:   { kr:'마이크를 쓸 수 없습니다. 브라우저 설정을 확인해주세요.',
                en:'Microphone unavailable. Check your browser settings.' },

  /* 답장 · 수정 · 삭제 */
  msgReply:   { kr:'답장', en:'Reply' },
  msgEdit:    { kr:'수정', en:'Edit' },
  msgDelete:  { kr:'삭제', en:'Delete' },
  msgCopy:    { kr:'복사', en:'Copy' },
  msgStar:    { kr:'즐겨찾기', en:'Save' },
  msgUnstar:  { kr:'즐겨찾기 해제', en:'Unsave' },
  msgReport:  { kr:'신고', en:'Report' },
  msgEdited:  { kr:'수정됨', en:'edited' },
  msgDelAsk:  { kr:'이 메시지를 지울까요?\n상대 화면에서도 사라집니다.',
                en:'Delete this message?\nIt disappears on their screen too.' },
  msgEditAsk: { kr:'고칠 내용', en:'New text' },
  msgReplyTo: { kr:'답장 중', en:'Replying to' },
  msgGone:    { kr:'삭제된 메시지', en:'Message deleted' },

  /* 검색 · 즐겨찾기 */
  fdTitle:    { kr:'대화 검색', en:'Search this conversation' },
  fdPlace:    { kr:'찾을 말', en:'Search' },
  fdNone:     { kr:'찾는 말이 없습니다.', en:'Nothing found.' },
  fdCount:    { kr:'{n}개', en:'{n} found' },
  fdStars:    { kr:'즐겨찾기', en:'Saved' },
  fdStarNone: { kr:'즐겨찾기한 메시지가 없습니다.', en:'Nothing saved yet.' },

  /* 신고 */
  rpTitle:    { kr:'신고하기', en:'Report' },
  rpNote:     { kr:'확인 후 조치하겠습니다.\n신고했다는 사실은 상대에게 알려지지 않습니다.',
                en:'We will review and act.\nThe other person is not told about this report.' },
  rpDetail:   { kr:'어떤 점이 문제였는지 적어주세요 (선택)',
                en:'Tell us what the problem was (optional)' },
  rpSend:     { kr:'신고 접수', en:'Submit report' },
  rpDone:     { kr:'신고가 접수되었습니다.', en:'Your report has been received.' },
  rpFailed:   { kr:'신고하지 못했습니다: {msg}', en:'Could not report: {msg}' },
  rp_sexual:   { kr:'음란물 · 성적인 콘텐츠', en:'Sexual or explicit content' },
  rp_violence: { kr:'폭력 · 위협', en:'Violence or threats' },
  rp_abuse:    { kr:'욕설 · 괴롭힘', en:'Abusive language or harassment' },
  rp_spam:     { kr:'스팸 · 광고', en:'Spam or advertising' },
  rp_fraud:    { kr:'사기 · 금전 요구', en:'Fraud or requests for money' },
  rp_privacy:  { kr:'개인정보 노출', en:'Exposure of personal information' },
  rp_other:    { kr:'기타', en:'Other' },

  /* 대화 */
  chatPlace:   { kr:'메시지 입력', en:'Message' },
  chatMyFace:  { kr:'나는 {face}', en:'You are {face}' },
  chatEmpty:   { kr:'첫 메시지를 보내보세요.', en:'Send the first message.' },
  chatRead:    { kr:'읽음', en:'Read' },
  chatTyping:  { kr:'입력 중…', en:'Typing…' },
  chatToday:   { kr:'오늘', en:'Today' },
  chatYesterday:{ kr:'어제', en:'Yesterday' },
  chatDeleted: { kr:'삭제된 메시지', en:'Message deleted' },
  chatClosed:  { kr:'끊긴 연결입니다. 메시지를 보낼 수 없습니다.',
                 en:'This connection was ended. You cannot send messages.' },
  chatRetry:   { kr:'다시', en:'Retry' },
  chatFailed:  { kr:'보내지 못했습니다: {msg}', en:'Could not send: {msg}' },
  chatCallSoon:{ kr:'통화는 다음 단계에서 붙습니다.', en:'Calling comes in the next step.' },

  /* 관계 상세 */
  dtlBack:     { kr:'연락처로', en:'Back to contacts' },
  dtlNotFound: { kr:'그런 연결이 없습니다.', en:'No such connection.' },
  dtlCall:     { kr:'통화', en:'Call' },
  dtlMessage:  { kr:'메시지', en:'Message' },
  dtlSoon:     { kr:'다음 단계에서 붙습니다.', en:'Coming in the next step.' },
  dtlPeerAlias:{ kr:'상대가 쓰는 이름', en:'The name they use' },
  dtlMyFace:   { kr:'내가 보여주는 별칭', en:'The alias they see' },
  dtlLinkedAt: { kr:'연결한 때', en:'Connected' },
  dtlMemo:     { kr:'초대 메모', en:'Invite note' },
  dtlChange:   { kr:'바꾸기', en:'Change' },
  dtlPinOn:    { kr:'위로 올리기', en:'Pin to top' },
  dtlPinOff:   { kr:'내리기', en:'Unpin' },
  dtlMuteOn:   { kr:'알림 끄기', en:'Mute' },
  dtlMuteOff:  { kr:'알림 켜기', en:'Unmute' },
  dtlNotify:   { kr:'알림', en:'Notifications' },
  dtlCut:      { kr:'이 연결 끊기', en:'Disconnect' },
  dtlCutAsk:   { kr:'연결을 끊으면 서로 연락할 수 없게 됩니다.\n다시 이으려면 초대를 새로 주고받아야 합니다.\n끊을까요?',
                 en:'Disconnecting means neither of you can reach the other.\nReconnecting needs a new invite.\nDisconnect?' },
  dtlFaceDone: { kr:'바꿨습니다. 상대 화면에도 반영됩니다.',
                 en:'Changed. Their screen is updated too.' },
  dtlFaceAsk:  { kr:'바꾸면 상대 화면에서 내 이름이 바로 바뀝니다.\n어떤 별칭으로 바꿀까요?',
                 en:'Their screen updates immediately.\nWhich alias should they see?' },

  /* 로그인 (alias_auth.html) */
  tagline:   { kr:'와이파이만 있으면 걸고 받는 비상폰입니다.\n와파 번호로 문자 · 음성 · 영상 통화를 하세요.',
               en:'The backup phone that works on Wi-Fi.\nText, voice and video calls with your WAFA number.' },
  nickLabel: { kr:'아이디', en:'ID' },
  nickHint:  { kr:'2~20자. 영문 소문자, 숫자, 한글, - _ 만 씁니다.\n가입 · 로그인에 씁니다. 알려 주면 상대가 나를 찾아 연결을 요청할 수 있어요.\n비밀번호는 누구에게도 알려 주지 마세요.',
               en:'2-20 characters. Lowercase letters, numbers, Korean, - and _ only.\nUsed to sign up and log in. Share it and people can find you and ask to connect.\nNever share your password.' },
  pwLabel:   { kr:'비밀번호', en:'Password' },
  pwHint:    { kr:'8자 이상', en:'At least 8 characters' },
  goBtn:     { kr:'시작하기', en:'Continue' },
  firstTime: { kr:'처음 쓰는 아이디면 계정이 새로 만들어집니다.',
               en:'A new ID creates a new account.' },

  /* 초대를 받고 처음 들어온 사람에게 */
  invLanding:  { kr:'누군가 당신을 초대했습니다', en:'Someone invited you' },
  invWhat:     { kr:'부름은 전화번호 없이 이어지는 전화입니다.\n초대를 받은 사람만 연락할 수 있습니다.\n번호도, 주소록도 필요 없습니다.',
                 en:'Burum is a phone that works without phone numbers.\nOnly people you invite can reach you.\nNo number, no address book.' },
  invKeep:     { kr:'가입하시면 이 초대가 바로 이어집니다.',
                 en:'Sign up and this invite connects right away.' },
  madeTitle: { kr:'계정이 만들어졌습니다', en:'Your account is ready' },
  madeSub:   { kr:'아래 복구 코드를 지금 적어두세요.\n이 화면을 벗어나면 다시 볼 수 없습니다.',
               en:'Write down the recovery code below.\nYou cannot see it again after leaving this screen.' },
  codeCap:   { kr:'복구 코드', en:'Recovery code' },
  warn1:     { kr:'비밀번호를 잊으면 이 코드로만 되찾을 수 있습니다.',
               en:'This code is the only way to recover a forgotten password.' },
  warn2:     { kr:'저희는 이 코드를 다시 보여드릴 수 없습니다.',
               en:'We cannot show you this code again.' },
  warn3:     { kr:'이 코드를 잃으면 연락처가 모두 사라집니다.',
               en:'If you lose it, all your contacts are gone.' },
  ackText:   { kr:'적어뒀습니다. 다시 볼 수 없다는 것을 이해합니다.',
               en:'I wrote it down. I understand it cannot be shown again.' },
  contBtn:   { kr:'계속', en:'Continue' },
  errNickShort:{ kr:'아이디는 2자 이상이어야 합니다.', en:'ID must be at least 2 characters.' },
  errNickLong: { kr:'아이디는 20자를 넘을 수 없습니다.', en:'ID cannot exceed 20 characters.' },
  errNickChar: { kr:'쓸 수 없는 글자가 있습니다: {bad}\n영문 소문자, 숫자, 한글, - _ 만 씁니다.',
                 en:'These characters cannot be used: {bad}\nOnly lowercase letters, numbers, Korean, - and _.' },
  errPwShort:  { kr:'비밀번호는 8자 이상이어야 합니다.', en:'Password must be at least 8 characters.' },
  errWrongPw:  { kr:'이미 쓰이는 아이디인데 비밀번호가 맞지 않습니다.',
                 en:'That ID is taken and the password does not match.' },
  errNoSession:{ kr:'계정은 만들어졌는데 로그인이 안 됐습니다.\nAuthentication → Email → Confirm email 이 꺼져 있는지 확인하세요.',
                 en:'The account was created but sign-in did not complete.\nCheck that Confirm email is turned off.' },
  errSaveCode: { kr:'복구 코드를 저장하지 못했습니다. 계속하지 마시고 알려주세요.',
                 en:'Could not save the recovery code. Please stop and report this.' },

  /* 별칭 (alias_me.html) */
  aliasIntro:   { kr:'상대마다 다른 별칭을 보여줄 수 있습니다.\n거래처에는 하나, 소개팅에는 다른 하나.',
                  en:'You can show a different alias to each person.\nOne for work, another for someone new.' },
  aliasEmpty:   { kr:'아직 별칭이 없습니다.\n하나 만들어야 초대를 보낼 수 있습니다.',
                  en:'No aliases yet.\nYou need one before you can send an invite.' },
  aliasNew:     { kr:'별칭 만들기', en:'Create alias' },
  aliasNameLbl: { kr:'상대에게 보일 이름', en:'Name others will see' },
  aliasNameHint:{ kr:'1~20자. 아무 글자나 됩니다.', en:'1-20 characters. Any characters.' },
  aliasDefault: { kr:'기본 별칭', en:'Default' },
  aliasMakeDef: { kr:'기본으로 지정', en:'Make default' },
  pkTitle:     { kr:'별칭 고르기', en:'Choose an alias' },
  pkNew:       { kr:'+ 새 별칭 만들기', en:'+ Create a new alias' },
  pkNewLabel:  { kr:'상대에게 보일 이름', en:'Name they will see' },
  pkNewGo:     { kr:'만들고 고르기', en:'Create and use' },
  pkCurrent:   { kr:'지금 쓰는 것', en:'in use' },
  aliasUseForInvite:{ kr:'이 별칭으로 초대 만들기', en:'Invite someone as this' },
  aliasCreated: { kr:'별칭을 만들었습니다.', en:'Alias created.' },
  errAliasName: { kr:'이름을 1~20자로 넣어주세요.', en:'Enter a name of 1-20 characters.' },
  errAliasDup:  { kr:'같은 이름의 별칭이 이미 있습니다.', en:'You already have an alias with that name.' },

  /* 초대 보내기 (alias_invite.html) */
  invTitle:    { kr:'초대 보내기', en:'Send invite' },
  invIntro:    { kr:'초대를 받은 사람만 나에게 연락할 수 있습니다.\n번호를 알려주는 것과 다릅니다. 이 초대 하나로 한 사람만 이어집니다.',
                 en:'Only someone with an invite can reach you.\nUnlike a phone number, one invite connects one person.' },
  invFaceLbl:  { kr:'어떤 별칭으로 만날까요', en:'Which alias will they see' },
  invMemoLbl:  { kr:'내 메모 (상대는 못 봅니다)', en:'Your note (they cannot see this)' },
  invMemoHint: { kr:'"전시회에서 만난 사람" 처럼 적어두면\n나중에 연락처에서 알아보기 쉽습니다.',
                 en:'Something like "met at the expo" makes it easier\nto recognise them in your contacts later.' },
  invUsesLbl:  { kr:'몇 명까지 쓸 수 있나요', en:'How many people can use it' },
  invUses1:    { kr:'한 사람 (기본)', en:'One person (default)' },
  invUses10:   { kr:'열 사람까지', en:'Up to ten' },
  invUses50:   { kr:'쉰 사람까지 (명함용)', en:'Up to fifty (for business cards)' },
  invExpLbl:   { kr:'언제까지 쓸 수 있나요', en:'How long is it valid' },
  invExp1d:    { kr:'하루', en:'One day' },
  invExp7d:    { kr:'일주일', en:'One week' },
  invExp30d:   { kr:'한 달', en:'One month' },
  invExpNever: { kr:'기한 없음', en:'No expiry' },
  invMake:     { kr:'📤 초대 링크 만들기', en:'📤 Create invite link' },
  qrShow:      { kr:'QR 보여주기', en:'Show QR' },
  qrScan:      { kr:'QR 찍기', en:'Scan QR' },
  qrTitle:     { kr:'마주 보고 찍으세요', en:'Point the camera at it' },
  qrNote:      { kr:'가장 안전한 방법입니다.\n아무 곳에도 아무것도 남지 않습니다.',
                 en:'This is the safest way.\nNothing is sent anywhere.' },
  qrCamera:    { kr:'카메라를 쓸 수 없습니다. 브라우저 설정을 확인해주세요.',
                 en:'Camera unavailable. Check your browser settings.' },
  qrNoSupport: { kr:'이 브라우저는 QR 읽기를 지원하지 않습니다.\n코드를 손으로 넣어주세요.',
                 en:'This browser cannot read QR codes.\nPlease type the code instead.' },
  qrFound:     { kr:'코드를 읽었습니다.', en:'Code found.' },
  qrOrCode:    { kr:'또는 코드를 손으로 넣기', en:'Or type the code' },
  qrFailed:    { kr:'QR 을 못 그렸습니다. 아래 코드나 주소를 쓰세요.',
                 en:'Could not draw the QR. Use the code or link below.' },
  invShareWhy: { kr:'초대를 어떻게 전할까요',
                 en:'How will you pass this along' },
  /* 🔴 2026-09-19 — [보내기] 를 쓰면 받는 분이 누르기만 하면 됩니다.
     ⚠ 코드를 옮겨 적게 하지 마세요. 초대받은 분이 이 앱에서 제일 먼저
       겪는 일이 그거면 안 됩니다. */
  invShareNote: { kr:'[보내기] 로 링크를 보내면 받는 분은 누르기만 하면 됩니다.\n마주 보고 계시면 위 QR 이 가장 안전합니다. 어디로도 안 나갑니다.',
                  en:'Use Send — they only have to tap the link.\nIf you are face to face, the QR above is safest: it goes nowhere.' },
  invCopied:   { kr:'주소를 복사했습니다. 카톡이나 문자에 붙여넣어 보내세요.',
                 en:'Link copied. Paste it into a message to send.' },
  invShareSys: { kr:'다른 앱으로 보내기', en:'Share' },
  invWillSee:  { kr:'이 초대로 이어지는 상대에게 보일 내 이름: {face}',   // 🔴 2026-12-23 「"김사장" 로」 조사 틀림
                 en:'Whoever uses this invite will see you as "{face}".' },
  invMadeTtl:  { kr:'초대를 만들었습니다', en:'Invite created' },
  invCodeCap:  { kr:'초대 코드', en:'Invite code' },
  invLinkCap:  { kr:'또는 이 주소를 보내세요', en:'Or send this link' },
  invCopyLink: { kr:'주소 복사', en:'Copy link' },
  invMineTtl:  { kr:'내가 만든 초대', en:'Invites you made' },
  invMineNone: { kr:'아직 만든 초대가 없습니다.', en:'You have not made any invites yet.' },
  invUsedOf:   { kr:'{used} / {max} 명이 씀', en:'{used} of {max} used' },
  invExpiredAt:{ kr:'{when} 까지', en:'until {when}' },
  invNoExpiry: { kr:'기한 없음', en:'no expiry' },
  invRevoke:   { kr:'취소', en:'Revoke' },
  invRevoked:  { kr:'취소됨', en:'Revoked' },
  invRevokeAsk:{ kr:'이 초대를 취소하면 아직 안 쓴 사람은 연결할 수 없습니다. 취소할까요?',
                 en:'Revoking means anyone who has not used it yet cannot connect. Revoke?' },
  errNoAlias:  { kr:'별칭을 먼저 하나 만들어주세요.', en:'Create an alias first.' },

  /* 초대 받기 (alias_join.html) */
  joinTitle:  { kr:'초대 받기', en:'Accept invite' },
  joinIntro:  { kr:'받으신 초대 코드를 넣어주세요.', en:'Enter the invite code you received.' },
  joinCodeLbl:{ kr:'초대 코드', en:'Invite code' },
  joinFaceLbl:{ kr:'상대에게 보여줄 내 별칭', en:'The alias they will see' },
  joinLabelLbl:{ kr:'이 사람을 뭐라고 부를까요 (나만 봅니다)',
                 en:'What will you call them (only you see this)' },
  joinLabelHint:{ kr:'비워두셔도 됩니다. 나중에 바꿀 수 있습니다.',
                  en:'You can leave this blank and change it later.' },
  joinBtn:    { kr:'연결하기', en:'Connect' },
  joinOkTtl:  { kr:'연결됐습니다', en:'Connected' },
  joinOkSub:  { kr:'이제 연락처에서 보입니다.', en:'They now appear in your contacts.' },
  joinGoList: { kr:'연락처 보기', en:'View contacts' },
  errJoinCode:    { kr:'초대 코드를 넣어주세요.', en:'Enter the invite code.' },
  errNotFound:    { kr:'그런 초대가 없습니다. 코드를 다시 확인해주세요.',
                    en:'No such invite. Please check the code.' },
  errRevoked:     { kr:'취소된 초대입니다.', en:'This invite was revoked.' },
  errExpired:     { kr:'기한이 지난 초대입니다.', en:'This invite has expired.' },
  errUsedUp:      { kr:'이미 다 쓰인 초대입니다.', en:'This invite has been fully used.' },
  errAlreadyUsed: { kr:'이 초대로는 이미 연결되어 있습니다.\n연락처에서 확인해보세요.',
                    en:'You are already connected through this invite.\nCheck your contacts.' },
  errOwnInvite:   { kr:'자기가 만든 초대는 쓸 수 없습니다.', en:'You cannot use your own invite.' },
  errBadPersona:  { kr:'별칭을 고르지 않았습니다.', en:'No alias selected.' },
  errNotLoggedIn: { kr:'로그인이 필요합니다.', en:'You need to sign in.' },

  /* 연락처 (alias_contacts.html) */
  cntTitle:   { kr:'연락처', en:'Contacts' },
  cntEmpty:   { kr:'아직 연결된 사람이 없습니다.\n초대를 보내거나 받아보세요.',
                en:'Nobody is connected yet.\nSend or accept an invite.' },
  cntUnnamed: { kr:'(이름 없음)', en:'(no name)' },
  cntRenameAsk:{ kr:'이 사람을 뭐라고 부를까요?', en:'What will you call them?' },
  cntSearch:   { kr:'이름으로 찾기', en:'Search by name' },
  cntGroup:    { kr:'별칭별', en:'By alias' },
  cntNoMatch:  { kr:'찾는 이름이 없습니다.', en:'No matching name.' },
  cntCount:    { kr:'{n}명', en:'{n}' },
  cntOpenDetail:{ kr:'관계 상세', en:'Relationship details' },
  cntSamePeer:{ kr:'같은 상대와 여러 번 이어졌습니다. 연결한 시각으로 구별하세요.',
                en:'You are connected to the same person more than once. Tell them apart by the time.' },
  cntCapMine: { kr:'내가 붙인 이름 · 나만 봅니다', en:'Your name for them · only you see this' },
  cntCapTheir:{ kr:'상대가 쓰는 별칭', en:'The alias they use' },
  cntLegend:  { kr:'이름이 셋인 이유\n· 큰 글씨 — 내가 상대를 부르는 이름. 상대는 못 봅니다.\n· 상대 별칭 — 상대가 나에게 보여주는 이름.\n· 내 별칭 — 내가 상대에게 보여주는 이름.',
                en:'Why three names\n· Large — what you call them. They never see it.\n· Their alias — the name they show you.\n· Your alias — the name they see for you.' },
  cntLegendOpen:{ kr:'이름이 왜 셋인가요?', en:'Why three names?' },
  sosBar:{ kr:'🆘 안심 긴급 · 보호자에게 바로 알림', en:'🆘 SOS · Alert your guardians now' },

  /* 🔴 2026-09-12 신설 — 별표 · 단축번호 · 정렬 */
  cntSort:      { kr:'정렬', en:'Sort' },
  cntSortRecent:{ kr:'최근 순', en:'Recent' },
  cntSortName:  { kr:'이름 순', en:'Name' },
  cntSortStar:  { kr:'별표 먼저', en:'Starred first' },
  cntSortSpeed: { kr:'단축번호 순', en:'Speed dial' },
  cntStarOn:    { kr:'★ 별표 켜기', en:'★ Add star' },
  cntStarOff:   { kr:'☆ 별표 끄기', en:'☆ Remove star' },
  cntSpeedSet:  { kr:'단축번호 정하기', en:'Set speed dial' },
  cntSpeedNone: { kr:'단축번호 없음', en:'No speed dial' },
  cntSpeedAsk:  { kr:'몇 번으로 할까요?', en:'Which number?' },
  cntSpeedTaken:{ kr:'{n}번은 "{who}" 가 쓰고 있습니다. 바꿀까요?',
                  en:'"{who}" already uses {n}. Replace?' },
  cntCallNow:   { kr:'☏ 전화 걸기', en:'☏ Call' },
  cntMsgNow:    { kr:'💬 메시지 보내기', en:'💬 Message' },
  cntMoveUp:    { kr:'▲ 한 칸 위로', en:'▲ Move up' },
  cntMoveDown:  { kr:'▼ 한 칸 아래로', en:'▼ Move down' },

  /* 🔴 2026-09-13 신설 — 별칭 사진 */
  faceChange:   { kr:'사진 바꾸기', en:'Change photo' },
  faceAdd:      { kr:'사진 넣기', en:'Add photo' },
  faceRemove:   { kr:'사진 지우기', en:'Remove photo' },
  faceTooBig:   { kr:'사진이 너무 큽니다. 2MB 아래로 줄여 주세요.',
                  en:'Photo too large. Please keep it under 2MB.' },
  faceWarnTtl:  { kr:'⚠ 사진을 올리기 전에', en:'⚠ Before you upload' },
  faceWarn1:    { kr:'얼굴 사진은 세상에서 가장 확실한 신분증입니다.',
                  en:'A face photo is the strongest form of ID there is.' },
  faceWarn2:    { kr:'다른 별칭에 같은 얼굴을 쓰면 두 관계가 같은 사람임이 드러납니다.',
                  en:'Using the same face on two aliases reveals they are one person.' },
  faceWarn3:    { kr:'한 번 보여준 사진은 상대가 내려받아 둘 수 있습니다.',
                  en:'Once seen, the other person may have saved it.' },
  faceWarn4:    { kr:'나중에 지워도 상대의 폰에 남은 것은 되돌릴 수 없습니다.',
                  en:'Deleting later cannot undo what is already on their phone.' },
  faceWarnAlt:  { kr:'얼굴 대신 그림·풍경·사물을 쓰셔도 충분히 구별됩니다.',
                  en:'A drawing, landscape or object works just as well.' },
  faceWarnNo:   { kr:'그만두기', en:'Cancel' },
  faceWarnYes:  { kr:'알고 있습니다', en:'I understand' },
  faceConfirm:  { kr:'이 사진을 "{face}" 의 얼굴로 씁니다.',
                  en:'This becomes the face of "{face}".' },
  faceAudience: { kr:'이 별칭으로 이어진 {n}명이 보게 됩니다.',
                  en:'{n} people linked through this alias will see it.' },
  faceAudience0:{ kr:'아직 이 별칭으로 이어진 사람은 없습니다.',
                  en:'Nobody is linked through this alias yet.' },
  faceRetry:    { kr:'다시 고르기', en:'Pick another' },
  faceGo:       { kr:'올리기', en:'Upload' },
  faceDone:     { kr:'사진을 바꿨습니다.', en:'Photo updated.' },
  faceGone:     { kr:'사진을 지웠습니다.', en:'Photo removed.' },
  faceNow:      { kr:'지금 이 사진을 쓰고 있습니다.', en:'This is the current photo.' },
  faceSwap:     { kr:'교체하기', en:'Replace' },
  faceDelBtn:   { kr:'삭제하기', en:'Delete' },
  faceCancel:   { kr:'취소하기', en:'Cancel' },

  /* 🔴 2026-09-14 신설 — 이용권 */
  plTrialLeft:  { kr:'무료 체험 {n}일 남았습니다', en:'{n} days left in your trial' },
  plBonus:      { kr:'지금 구매하면 1개월 더', en:'Buy now and get 1 extra month' },
  plOver:       { kr:'이용권이 끝났습니다 · 받기만 됩니다',
                  en:'Your plan has ended · you can still receive' },
  plBuy:        { kr:'구매', en:'Buy' },
  plExtend:     { kr:'연장', en:'Extend' },

  /* 🔴 2026-09-22 신설 — 계정 삭제 */
  dlMenu:       { kr:'계정 삭제', en:'Delete account' },
  dlTitle:      { kr:'계정 삭제', en:'Delete account' },
  dlSub:        { kr:'신청하시면 7일 뒤에 지워집니다. 그 사이 다시 로그인해 취소하실 수 있습니다.',
                  en:'Your account is deleted 7 days after you ask. You can cancel by signing in before then.' },
  dlGoneTtl:    { kr:'지워지는 것', en:'What is deleted' },
  dlGone1:      { kr:'별칭 · 얼굴 사진 · 갤러리 · 설정', en:'Aliases, photos, galleries and settings' },
  dlGone2:      { kr:'모든 녹음·녹화 — 상대 쪽에서도 함께 지워집니다',
                  en:'All recordings — they are removed for the other person too' },
  dlGone3:      { kr:'남은 이용권 기간', en:'Any time left on your plan' },
  dlGone4:      { kr:'로그인 계정 — 같은 아이디로 다시 들어올 수 없습니다',
                  en:'Your login — you will not be able to sign in with this ID again' },
  dlStayTtl:    { kr:'남는 것', en:'What remains' },
  dlStay1:      { kr:'주고받은 메시지는 상대의 대화창에 "떠난 사람" 으로 남습니다. 누구였는지는 남지 않습니다.',
                  en:'Messages stay in the other person\'s chat as "someone who left". Who you were is not kept.' },
  dlStay2:      { kr:'결제 기록 — 법에 따라 5년 보관하며, 이름은 지웁니다.',
                  en:'Payment records — kept for 5 years as required by law, without your name.' },
  dlType:       { kr:'확인을 위해 아이디 "{nick}" 을 적어주세요.',
                  en:'To confirm, type your ID "{nick}".' },
  dlGo:         { kr:'계정 삭제 신청', en:'Request deletion' },
  dlAsk:        { kr:'정말 계정 삭제를 신청할까요?\n7일 안에는 취소할 수 있습니다.',
                  en:'Request account deletion?\nYou can cancel within 7 days.' },
  dlWaiting:    { kr:'계정이 {when} 에 지워집니다.\n그 전에 아래 단추를 누르시면 취소됩니다.',
                  en:'Your account will be deleted on {when}.\nPress the button below to cancel.' },
  dlCancel:     { kr:'삭제 취소', en:'Cancel deletion' },
  dlCancelled:  { kr:'삭제를 취소했습니다. 그대로 쓰시면 됩니다.',
                  en:'Deletion cancelled. Nothing has changed.' },
  dlBar:        { kr:'계정이 {when} 에 지워집니다', en:'Your account will be deleted on {when}' },
  goneName:     { kr:'떠난 사람', en:'Someone who left' },
  clReconnecting:{ kr:'연결이 잠시 끊겼습니다. 다시 잇는 중…',
                   en:'Connection dropped. Reconnecting…' },
  chatGone:     { kr:'상대가 떠났습니다. 지난 대화는 그대로 볼 수 있지만, 더는 보낼 수 없습니다.',
                  en:'This person has left. You can still read past messages, but cannot send new ones.' },
  chatGonePh:   { kr:'상대가 떠나 보낼 수 없습니다', en:'They have left — you cannot send' },
  chatClosedPh: { kr:'끊긴 관계입니다', en:'This connection has ended' },

  /* 🔴 2026-09-21 — 스토어 결제 */
  stPayGoogle:  { kr:'Google Play 로 결제', en:'Pay with Google Play' },
  stPayApple:   { kr:'App Store 로 결제', en:'Pay with the App Store' },
  stNote:       { kr:'결제와 환불은 스토어가 처리합니다. 카드 정보는 부름에 전달되지 않습니다.',
                  en:'Payment and refunds are handled by the store. Your card details never reach Burum.' },
  stSoon:       { kr:'스토어 결제를 준비하고 있습니다. 곧 열립니다.',
                  en:'Store payment is being set up and will open soon.' },
  stWait:       { kr:'결제창을 여는 중…', en:'Opening payment…' },
  stChecking:   { kr:'결제를 확인하는 중…', en:'Checking your payment…' },
  stDone:       { kr:'{n}개월이 더해졌습니다. 고맙습니다.',
                  en:'{n} months added. Thank you.' },
  stCanceled:   { kr:'결제를 그만두었습니다.', en:'Payment was cancelled.' },
  stCleared:    { kr:'취소·환불된 결제를 정리했습니다. 이제 다시 사실 수 있습니다.',
                  en:'A cancelled or refunded payment was cleared. You can buy again now.' },
  stPending:    { kr:'결제가 확정되면 이용권이 더해집니다. 잠시 기다려 주세요.',
                  en:'Your plan will be added once the payment clears.' },
  stFailed:     { kr:'결제를 확인하지 못했습니다. 돈이 빠져나갔다면 앱을 완전히 껐다 켜주세요. 한 번 더 확인합니다. 그래도 안 되면 고객센터로 알려주세요.',
                  en:'We could not verify the payment. If you were charged, fully close and reopen the app and we will check again. If that does not help, please contact us.' },
  /* 🔴 2026-09-28 — 추가 용량 (1GB · 3개월 · 2,000원)
     ⚠ 값은 여기와 Play Console · 서버(alias-plan-google-verify) 세 곳이 같아야 합니다. */
  sgTitle:      { kr:'저장 공간', en:'Storage' },
  sgSub:        { kr:'갤러리에 올린 사진·영상이 쓰는 자리입니다.',
                  en:'Space used by photos and videos in your gallery.' },
  sgUsed:       { kr:'{used} / {cap} 사용', en:'{used} of {cap} used' },
  sgBase:       { kr:'이용권에 포함 {n}GB', en:'Included with your plan: {n}GB' },
  sgPack:       { kr:'추가 {n}GB · {when}까지', en:'Extra {n}GB · until {when}' },
  sgNoPack:     { kr:'추가 용량이 없습니다.', en:'No extra storage.' },
  sgBuyTtl:     { kr:'추가 용량', en:'Extra storage' },
  sgBuyDesc:    { kr:'1GB · 3개월 · 2,000원\n결제창에서 수량을 고르시면 한 번에 여러 개를 사실 수 있습니다. 산 날부터 3개월 동안 쓰실 수 있고, 묶음마다 끝나는 날이 따로 있습니다.',
                  en:'1GB · 3 months · ₩2,000\nChoose a quantity in the payment window to buy several at once. Each pack lasts 3 months from the day you buy it.' },
  sgBuyBtn:     { kr:'Google Play 로 추가 용량 사기', en:'Buy extra storage with Google Play' },
  sgWebOnly:    { kr:'추가 용량은 지금 안드로이드 앱에서 사실 수 있습니다.',
                  en:'Extra storage can currently be bought in the Android app.' },
  sgDone:       { kr:'{n}GB 가 더해졌습니다. {when}까지 쓰실 수 있습니다.',
                  en:'{n}GB added. You can use it until {when}.' },
  sgPending:    { kr:'결제가 확정되면 추가 용량이 더해집니다. 잠시 기다려 주세요.',
                  en:'Extra storage will be added once the payment clears.' },
  sgOver:       { kr:'저장 공간이 {over} 넘쳤습니다. 새로 올리기는 멈췄고, {when}에 넘친 만큼 오래된 사진·영상부터 지워집니다.\n추가 용량을 사시거나 지우시면 풀립니다.',
                  en:'You are {over} over your storage. Uploading is paused, and on {when} the oldest photos and videos will be removed until you fit.\nBuying extra storage or deleting items clears this.' },
  sgRules:      { kr:'· 추가 용량이 끝나 넘치면 새로 올리기만 멈춥니다. 보기와 받기는 그대로 됩니다.\n· 30일 동안 기다리며 세 번 알려드립니다.\n· 그래도 넘치면 넘친 만큼만 오래된 것부터 지워집니다. 대화 글은 지워지지 않습니다.\n· 자동으로 다시 결제되지 않습니다.',
                  en:'· When extra storage ends and you are over, only new uploads pause. Viewing and receiving keep working.\n· We wait 30 days and remind you three times.\n· If still over, only the overflow is removed, oldest first. Chat messages are never removed.\n· It does not renew automatically.' },
  sgGo:         { kr:'저장 공간', en:'Storage' },
  sgLinkTtl:    { kr:'저장 공간이 모자라세요?', en:'Running out of storage?' },
  sgLinkSub:    { kr:'추가 용량 1GB · 3개월 · 2,000원', en:'Extra storage 1GB · 3 months · ₩2,000' },
  plTitle:      { kr:'이용권', en:'Plan' },
  plNote2:      { kr:'남은 기간에 이어서 더해집니다. 자동으로 다시 결제되지 않습니다.',
                  en:'Added on top of what is left. It does not renew automatically.' },
  plUntilLeft:  { kr:'이용권 {when} 까지 · {n}일 남음',
                  en:'Plan valid until {when} · {n} days left' },
  plNeedTtl:    { kr:'이용권이 필요합니다', en:'A plan is required' },
  plNeed1:      { kr:'보내기와 걸기는 이용권이 있어야 합니다. 받기와 읽기는 그대로 됩니다.',
                  en:'Sending and calling need a plan. Receiving and reading still work.' },
  /* 🔴 2026-09-17 — 값 개편. 갤러리와 녹음·녹화가 들어왔습니다.
     ⚠ 값을 고치면 여기와 alias_pricing_plans 표 **둘 다** 고쳐야 합니다.
       화면은 표에서 읽지만 이 안내문만은 글씨로 박혀 있습니다. */
  plNeed2:      { kr:'3개월 5,500원 · 6개월 9,500원 · 12개월 16,000원',
                  en:'3 months ₩5,500 · 6 months ₩9,500 · 12 months ₩16,000' },

  /* 🔴 2026-09-14 — 구매 화면 */
  plBuyTitle:   { kr:'이용권', en:'Plan' },
  plBuySub:     { kr:'별칭도 이어진 사람도 제한이 없습니다.\n받기와 읽기는 이용권 없이도 늘 됩니다.',
                  en:'Unlimited aliases and contacts.\nReceiving and reading always work.' },
  plBonusBig:   { kr:'🎁 체험 기간에 구매하시면 1개월을 더 드립니다. 처음 한 번만 드리는 혜택입니다.',
                  en:'🎁 Buy during your trial and get 1 extra month. First purchase only.' },
  plPlusOne:    { kr:'+1개월', en:'+1 month' },
  plMonths:     { kr:'{n}개월', en:'{n} months' },
  plUseFor:     { kr:'{n}개월 동안 쓰실 수 있습니다', en:'You get {n} months' },
  plPayWay:     { kr:'결제 방법', en:'Payment' },
  plPayCard:    { kr:'신용카드 · 계좌이체 (이니시스)', en:'Card · Bank transfer' },
  plPayNow:     { kr:'결제하기', en:'Pay now' },
  plBuyerTtl:   { kr:'구매자 정보', en:'Buyer details' },
  plBuyerName:  { kr:'이름', en:'Name' },
  plBuyerTel:   { kr:'연락처 (없으면 비워두세요)', en:'Phone (optional)' },
  plPrivacy:    { kr:'결제사가 요구하는 정보입니다. 부름은 저장하지 않으며, 상대에게도 보이지 않습니다.',
                  en:'Required by the payment provider. Burum does not store it, and nobody you talk to can see it.' },
  plNoPaypal:   { kr:'PayPal 을 불러오지 못했습니다. 카드 결제를 이용해 주세요.',
                  en:'Could not load PayPal. Please use card payment.' },
  plNeedName:   { kr:'이름을 적어주세요.', en:'Please enter your name.' },
  plPickFirst:  { kr:'먼저 기간을 골라주세요.', en:'Please choose a period first.' },
  plIniSdk:     { kr:'결제 모듈을 불러오지 못했습니다. 잠시 뒤 다시 해주세요.',
                  en:'Could not load the payment module. Please try again shortly.' },
  plFailed:     { kr:'결제를 마치지 못했습니다.', en:'Payment could not be completed.' },
  /* 🔴 2026-09-17 — 저장 정리 규칙을 반드시 알립니다.
     ⚠ 말없이 지우면 손님이 잃은 줄도 모릅니다. 사는 자리에서 미리
       적어두어야 나중에 지울 수 있습니다. 약관에도 넣으세요. */
  plNote:       { kr:'· 기간이 끝나도 받기와 읽기는 그대로 됩니다.\n· 남은 기간이 있으면 이어서 더해집니다.\n· 자동으로 다시 결제되지 않습니다.\n· 저장 공간 3GB. 다 차면 지우시거나 추가 용량(1GB · 3개월)을 사실 수 있습니다.\n· 기간이 끝나고 3개월이 지나면 저장하신 사진·영상이 지워집니다. 미리 알려드립니다.',
                  en:'· Receiving and reading keep working after it ends.\n· Remaining time is added on.\n· It does not renew automatically.\n· 3GB of storage. Free up space or add extra storage (1GB · 3 months).\n· Stored photos and videos are removed 3 months after your plan ends. We will remind you first.' },

  /* 결제 결과 */
  plResultTitle:{ kr:'결제 결과', en:'Payment' },
  plOkTtl:      { kr:'결제가 끝났습니다', en:'Payment complete' },
  plOkSub:      { kr:'이제 보내기와 걸기가 됩니다.', en:'You can send and call again.' },
  plUntil:      { kr:'{when} 까지 쓰실 수 있습니다', en:'Valid until {when}' },
  plFailTtl:    { kr:'결제를 마치지 못했습니다', en:'Payment did not complete' },
  plFailSub:    { kr:'돈이 빠져나가지 않았습니다. 다시 해보셔도 됩니다.',
                  en:'You were not charged. You can try again.' },
  plSlow:       { kr:'결제는 됐는데 이용권 처리가 늦어지고 있습니다. 잠시 뒤 앱을 다시 열어보세요. 그래도 안 되면 주문번호와 함께 알려주세요.',
                  en:'Payment went through but the plan is taking a moment. Reopen the app shortly. If it still does not work, contact us with the order number.' },
  plGoHome:     { kr:'연락처로 가기', en:'Go to contacts' },
  plTryAgain:   { kr:'다시 해보기', en:'Try again' },
  plOrderNo:    { kr:'주문번호 {id}', en:'Order {id}' },

  /* 🔴 2026-09-15 신설 — 처음 오신 분께 보여드리는 첫 화면

     ⚠ "메신저" 라는 말을 안 씁니다. 그 말을 쓰는 순간 카카오톡과
       비교됩니다. **"번호를 안 줘도 되는 방법"** 으로 세웁니다.
     ⚠ 기능(암호화·통화)을 먼저 말하지 않습니다. **손님이 겪은 불편**부터
       말해야 읽힙니다.
     ⚠ "보이스피싱을 막습니다" 는 쓰지 않습니다. 못 막는 경우가 있고,
       그렇게 광고했다 피해가 나면 책임 문제가 됩니다.
       대신 "모르는 사람은 걸 수 없습니다" 라는 사실만 적습니다. */
  /* 🔴 2026-12-07 와파 소개로 다시 씀 — 부름(별칭) 소개 · 「7일 무료 체험」(와파엔 없음, 약관: 무료 체험 없음) 바로잡음 */
  hlTitle:   { kr:'와이파이만 있으면 걸고 받는 비상폰',
               en:'An emergency phone that works on Wi-Fi' },
  hlLead1:   { kr:'유심이 없어도, 해외에서도, 서랍 속 공기계로도.',
               en:'No SIM, abroad, or an old phone in a drawer — it still works.' },
  hlLead2:   { kr:'와이파이나 이웃의 핫스팟만 있으면 와파 번호로 문자 · 음성 · 영상 통화를 이어 갑니다.',
               en:'With Wi-Fi or a hotspot, text and make voice and video calls with your WAFA number.' },
  hlLead3:   { kr:'와파는 위브 사용자끼리 연결되는 앱 전용 번호를 드립니다. 112 · 119는 휴대폰 기본 전화로 거세요.',
               en:'WAFA gives you an app number that connects WAFA and Weave users. Call 112 / 119 with your phone’s own dialer.' },

  hlF1T:     { kr:'유심 없는 공기계도 가족 비상폰으로', en:'Turn a spare phone into a family emergency phone' },
  hlF1B:     { kr:'통신사 가입 없이 와이파이만으로 걸고 받습니다. 아이 · 어르신 휴대폰으로도 좋아요.',
               en:'No carrier plan — calls over Wi-Fi. Good for kids and older parents.' },
  hlF2T:     { kr:'로밍 없이 해외에서도', en:'Abroad without roaming' },
  hlF2B:     { kr:'와파끼리라면 세계 어디서나 와이파이로 그대로 걸고 받습니다.',
               en:'WAFA to WAFA works anywhere in the world over Wi-Fi.' },
  hlF3T:     { kr:'진짜 전화기처럼', en:'Works like a real phone' },
  hlF3B:     { kr:'통화 중 대기 · 음성사서함 · 착신 전환 · 단축다이얼까지. 옛날 전화기 모양 다이얼 화면도 있어요.',
               en:'Call waiting, voicemail, forwarding and speed dial — plus a classic rotary dial screen.' },
  hlF4T:     { kr:'문자는 끊기지 않게', en:'Texts never stop' },
  hlF4B:     { kr:'구독이 끝나도 문자 보내기 · 받기와 전화 받기는 계속 됩니다.',
               en:'Even after your subscription ends, texting and receiving calls keep working.' },

  hlCall:    { kr:'번호 전화(바로 연결)와 별칭 전화(내가 수락해야 연결) 두 가지를 함께 씁니다.',
               en:'Use two lines together: an open number and an alias that connects only when you accept.' },
  hlPrice:   { kr:'한 달 1,500원 · 1년이면 한 달 825원 · 자동결제, 언제든 해지',
               en:'₩1,500 a month · ₩825 a month on a 1-year plan · auto-renew, cancel anytime' },
  hlStart:   { kr:'시작하기', en:'Get started' },
  hlAgain:   { kr:'소개 다시 보기', en:'About Burum' },

  /* 🔴 2026-09-15 신설 — 초대장 인쇄 */
  prBtn:     { kr:'🖨 인쇄 · PDF 로 받기', en:'🖨 Print / Save as PDF' },
  prTitle:   { kr:'초대장 인쇄', en:'Print invitation' },
  prPick:    { kr:'어떻게 뽑을까요?', en:'Choose a layout' },
  prBig:     { kr:'A4 한 장 가득', en:'Full A4 page' },
  prBigD:    { kr:'가게 문·게시판에 붙이기', en:'For a door or notice board' },
  prSize:    { kr:'{s} · {n}장', en:'{s} · {n} per page' },
  prDCard:   { kr:'명함 크기 · 폰 뒤에 넣거나 건네주기',
               en:'Business-card size · keep in your case or hand over' },
  prDSq:     { kr:'정사각 · 물건이나 게시판에 붙이기',
               en:'Square · stick on an item or board' },
  prAlias:   { kr:'어느 별칭으로 뽑을까요?', en:'Which alias?' },
  prNoInvite:{ kr:'이 별칭으로 만든 초대가 없습니다. 먼저 하나 만드세요.',
               en:'No invite for this alias yet. Create one first.' },
  prRow:     { kr:'인쇄', en:'Print' },
  prPrev:    { kr:'미리보기', en:'Preview' },
  prPvTip:   { kr:'A4 한 장에 이렇게 찍힙니다. 점선을 따라 자르세요.',
               en:'This is one A4 page. Cut along the dotted lines.' },
  prPdfTip:  { kr:'인쇄 창에서 "PDF 로 저장" 을 고르시면 파일로 받습니다.',
               en:'Choose "Save as PDF" in the print dialog to get a file.' },
  prBack:    { kr:'← 크기 다시 고르기', en:'← Change size' },
  prDoIt:    { kr:'🖨 인쇄 · PDF 저장', en:'🖨 Print / Save PDF' },
  invDead:   { kr:'다 쓴 초대', en:'Used up' },
  invExpired:{ kr:'기간이 지났습니다', en:'Expired' },
  prDoneTtl: { kr:'인쇄 창을 닫았습니다', en:'Print dialog closed' },
  prDone1:   { kr:'"PDF 로 저장" 을 고르셨다면 폰의 **다운로드** 폴더에 들어 있습니다.',
               en:'If you chose "Save as PDF", the file is in your Downloads folder.' },
  prDone2:   { kr:'프린터로 뽑으셨다면 그대로 끝났습니다.',
               en:'If you sent it to a printer, you are done.' },
  prShare:   { kr:'초대 링크 공유하기', en:'Share invite link' },
  qrPrint:   { kr:'QR 인쇄', en:'Print QR' },

  /* 🔴 2026-09-20 신설 — 관리자 이용권 지급 */
  adTitle:   { kr:'이용권 주기', en:'Grant a plan' },
  adSub:     { kr:'테스터나 시험 계정에 돈을 안 받고 이용권을 드립니다.',
               en:'Give a plan to testers without payment.' },
  adWarn:    { kr:'⚠ 누구에게 얼마를 왜 줬는지 모두 기록에 남습니다. 아래에서 보실 수 있습니다.',
               en:'⚠ Every grant is logged — who, how long, and why. See below.' },
  adFindPh:  { kr:'아이디 앞부분', en:'Start of the ID' },
  adFind:    { kr:'찾기', en:'Find' },
  adSearching:{ kr:'찾는 중…', en:'Searching…' },
  adNone:    { kr:'그런 분이 없습니다.', en:'No one found.' },
  adJoined:  { kr:'{when} 가입', en:'Joined {when}' },
  adAliases: { kr:'별칭 {n}개', en:'{n} aliases' },
  adPaid:    { kr:'이용권', en:'Plan until' },
  adTrial:   { kr:'체험', en:'Trial until' },
  adLeft:    { kr:'{n}일 남음', en:'{n} days left' },
  adOver:    { kr:'끝남', en:'ended' },
  adGive:    { kr:'{n}개월', en:'{n} mo' },
  adAsk:     { kr:'{who}님께 {n}개월을 드릴까요?\n\n돈을 안 받고 주는 것이며 기록에 남습니다.',
               en:'Give {who} {n} months?\n\nThis is free of charge and will be logged.' },
  adWhy:     { kr:'왜 드리는지 적어주세요. (기록에 남습니다)',
               en:'Why? (this is logged)' },
  adWhyDefault:{ kr:'테스터', en:'Tester' },
  adDone:    { kr:'{who}님께 {n}개월을 드렸습니다. 이제 {when} 까지입니다.',
               en:'Gave {who} {n} months. Now valid until {when}.' },
  adLog:     { kr:'준 기록', en:'Grant log' },
  adLogNone: { kr:'아직 없습니다.', en:'Nothing yet.' },
  adNotAdmin:{ kr:'관리자만 볼 수 있는 화면입니다.', en:'Admins only.' },
  adMenu:    { kr:'이용권 주기 (관리자)', en:'Grant a plan (admin)' },

  /* 🔴 2026-09-19 — 또렷하게 읽히는 색 셋 */
  thWhite:   { kr:'흰색', en:'White' },
  thSky:     { kr:'흰색 · 하늘 대화창', en:'White · sky chat' },
  thCrisp:   { kr:'또렷', en:'Crisp' },
  thCream:   { kr:'크림', en:'Cream' },
  thSlate:   { kr:'진회', en:'Slate' },

  /* 글씨 크기·굵기 */
  fsTitle:   { kr:'글씨 크기', en:'Text size' },
  fsMd:      { kr:'보통', en:'Normal' },
  fsLg:      { kr:'크게', en:'Large' },
  fsXl:      { kr:'아주 크게', en:'Extra large' },
  fwTitle:   { kr:'글씨 굵기', en:'Text weight' },
  fwNormal:  { kr:'보통', en:'Normal' },
  fwBold:    { kr:'굵게', en:'Bold' },
  fsNote:    { kr:'읽기 불편하시면 크기를 키우고 굵기를 굵게 해보세요. 색보다 효과가 큽니다.',
               en:'If it is hard to read, try a larger, bolder text. It helps more than colour.' },
  ffTitle:   { kr:'글씨체', en:'Typeface' },
  ffSystem:  { kr:'폰 설정 따름', en:'Phone default' },
  ffGothic:  { kr:'고딕', en:'Gothic' },
  ffMyeongjo:{ kr:'명조', en:'Serif' },
  ffDotum:   { kr:'돋움', en:'Dotum' },
  ffHand:    { kr:'손글씨', en:'Handwriting' },
  ffNote:    { kr:'폰에 이미 있는 글씨체만 씁니다. 폰에 없으면 기본 글씨로 보입니다.',
               en:'Only typefaces already on your phone. If missing, the default is used.' },

  /* 🔴 2026-09-18 신설 — 갤러리 */
  glTitle:    { kr:'갤러리', en:'Gallery' },
  glMine:     { kr:'내 갤러리', en:'My gallery' },
  /* 🔴 2026-09-18 고침 — 같은 글씨를 두 자리에 썼다가 손님이
     헷갈렸습니다. 위는 오가는 단추, 아래는 저장하는 단추입니다.
     하는 일이 다르면 글씨도 달라야 합니다. */
  glEdit:     { kr:'꾸미기', en:'Edit' },
  glDone:     { kr:'그만두기', en:'Cancel' },
  glSave:     { kr:'저장하기', en:'Save' },
  glEmpty:    { kr:'아직 아무것도 없습니다.', en:'Nothing here yet.' },
  glEmptyMine:{ kr:'사진이나 영상을 올려 이 별칭의 공간을 꾸며보세요.',
                en:'Add photos or videos to make this alias your own.' },
  glHeadline: { kr:'대문글', en:'Headline' },
  glHeadPh:   { kr:'한 줄로 남기고 싶은 말', en:'A line you want to leave' },
  glAdd:      { kr:'＋ 사진·영상 넣기', en:'＋ Add photo or video' },
  glMusic:    { kr:'배경음', en:'Background music' },
  glMusicNo:  { kr:'없음', en:'None' },

  /* 🔴 2026-09-20 — 배경음 갈래 (music_manager.py 와 같은 순서) */
  mdCelebration:  { kr:'축하 · 기쁨', en:'Celebration' },
  mdMourning:     { kr:'애도 · 추모', en:'Mourning' },
  mdBreakup:      { kr:'이별 · 슬픔', en:'Heartbreak' },
  mdEncouragement:{ kr:'건승 · 응원', en:'Encouragement' },
  mdPets:         { kr:'반려동물 휴식', en:'For pets' },
  mdBright:       { kr:'상쾌 · 밝음', en:'Bright' },
  mdDark:         { kr:'어두움 · 고독', en:'Dark' },
  mdMoving:       { kr:'이사 · 새 출발', en:'New beginnings' },
  mdUnknown:      { kr:'기타 · 자유 곡', en:'Other · free picks' },
  mdEtc:          { kr:'그 밖', en:'Other' },
  mdAll:          { kr:'갈래 전체', en:'All moods' },
  glYoutube:  { kr:'유튜브 영상', en:'YouTube video' },
  glYtPh:     { kr:'유튜브 주소를 붙여넣으세요', en:'Paste a YouTube link' },
  glYtBad:    { kr:'유튜브 주소가 아닙니다.', en:'That is not a YouTube link.' },
  glOpen:     { kr:'이어진 분들에게 보이기', en:'Visible to people linked here' },
  glClosed:   { kr:'지금은 닫아두었습니다', en:'Closed for now' },
  glDel:      { kr:'지우기', en:'Delete' },
  glLeft:     { kr:'앞으로', en:'Move earlier' },
  glRight:    { kr:'뒤로', en:'Move later' },
  glOrder:    { kr:'화살표로 순서를 바꾸실 수 있습니다. 맨 앞엣것이 크게 보입니다.',
                en:'Use the arrows to reorder. The first one shows largest.' },

  /* 🔴 2026-09-19 — 갤러리 배경 사진 */
  cvTitle:    { kr:'배경 사진', en:'Background' },
  cvAdd:      { kr:'＋ 배경 사진 넣기', en:'＋ Add a background' },
  cvChange:   { kr:'배경 바꾸기', en:'Change background' },
  cvRemove:   { kr:'배경 없애기', en:'Remove background' },
  cvNote:     { kr:'화면 전체에 깔립니다. 이 갤러리에서만 보이고 다른 화면은 그대로입니다.',
                en:'Fills this gallery only. Other screens stay as they are.' },
  cvDim:      { kr:'글씨가 잘 보이게', en:'Keep text readable' },
  cvDimNote:  { kr:'배경이 밝으면 글씨가 안 읽힙니다. 진하게 할수록 글씨가 또렷해집니다.',
                en:'A bright photo hides text. Darker keeps it readable.' },
  cvDim0:     { kr:'막 없음', en:'None' },
  cvDim35:    { kr:'연하게', en:'Light' },
  cvDim55:    { kr:'보통', en:'Medium' },
  cvDim75:    { kr:'진하게', en:'Dark' },
  cvRemoveAsk:{ kr:'배경 사진을 없앨까요?', en:'Remove the background?' },
  glDelAsk:   { kr:'이것을 지울까요? 되돌릴 수 없습니다.',
                en:'Delete this? It cannot be undone.' },
  glUsed:     { kr:'{used} / {cap} 썼습니다', en:'{used} of {cap} used' },
  glFull:     { kr:'저장 공간이 찼습니다. ({used} / {cap})\n지우신 만큼 다시 쓸 수 있습니다. "나 → 저장 공간" 에서 추가 용량을 사실 수도 있습니다.',
                en:'Storage is full. ({used} / {cap})\nDelete something to free up space, or add extra storage in Me → Storage.' },
  glUploading:{ kr:'올리는 중…', en:'Uploading…' },
  glSquashing:{ kr:'줄이는 중…', en:'Compressing…' },
  glSaved:    { kr:'저장했습니다.', en:'Saved.' },
  glSavedGo:  { kr:'저장했습니다. 지금 보이는 모습이 상대에게 보이는 모습입니다.',
                en:'Saved. This is exactly what others will see.' },
  glNoSee:    { kr:'이 갤러리를 볼 수 없습니다.', en:'You cannot see this gallery.' },
  glWhoSees:  { kr:'이 별칭으로 이어진 분들만 봅니다.',
                en:'Only people linked through this alias can see it.' },
  glPlay:     { kr:'♪ 소리 켜기', en:'♪ Play music' },
  glStop:     { kr:'♪ 소리 끄기', en:'♪ Stop music' },
  glVisit:    { kr:'갤러리 보기', en:'See gallery' },

  /* 🔴 2026-09-19 신설 — 통화 녹음·녹화

     ⚠ 글씨 하나하나가 **무슨 일이 일어나는지** 말해야 합니다.
       "15일이면" 처럼 줄여 쓰면 허락인지 거절인지 모호합니다.
       상대에게 영향을 주는 기능이라 특히 그렇습니다. */
  rcBtn:      { kr:'🔴 녹음', en:'🔴 Record' },
  rcAskTtl:   { kr:'이 통화를 녹음합니다', en:'Record this call' },
  rcAskNote:  { kr:'상대에게 알리고 허락을 받습니다. 몰래 녹음할 수 없습니다.',
                en:'The other person is told and must agree. Silent recording is not possible.' },
  rcHowLong:  { kr:'얼마나 보관할까요?', en:'How long should it be kept?' },
  rcDays:     { kr:'{n}일', en:'{n} days' },
  rcSend:     { kr:'녹음 신청하기', en:'Ask to record' },
  rcCancel:   { kr:'그만두기', en:'Cancel' },

  /* 받는 쪽 */
  rcGotTtl:   { kr:'🔴 녹음 요청', en:'🔴 Recording request' },
  rcGotBody:  { kr:'{who}님이 이 통화를 녹음하려고 합니다.\n{n}일 동안 보관됩니다.',
                en:'{who} wants to record this call.\nIt would be kept for {n} days.' },
  rcGot1:     { kr:'녹음은 두 분 다 들을 수 있습니다',
                en:'Both of you can listen to it' },
  rcGot2:     { kr:'두 분 다 언제든 지울 수 있습니다',
                en:'Either of you can delete it at any time' },
  rcGot3:     { kr:'보관 기간은 줄이실 수 있습니다',
                en:'You may shorten how long it is kept' },
  rcYes:      { kr:'{who}님의 녹음 신청 허락', en:'Allow {who} to record' },
  rcYesShort: { kr:'보관 기간 {n}일이면 허락', en:'Allow, but keep only {n} days' },
  rcNo:       { kr:'녹음 거절', en:'Refuse recording' },

  /* 줄여서 왔을 때 — 신청한 쪽에 다시 묻습니다 */
  rcCutTtl:   { kr:'{n}일로 하시겠답니다', en:'They propose {n} days' },
  rcCutBody:  { kr:'{who}님이 보관 기간을 {n}일로 줄여 허락하셨습니다. 그렇게 할까요?',
                en:'{who} agreed but wants it kept for only {n} days. Go ahead?' },
  rcCutYes:   { kr:'그렇게 합시다', en:'Agreed' },
  rcCutNo:    { kr:'그만두겠습니다', en:'Never mind' },

  /* 결과 */
  rcRefused:  { kr:'상대가 녹음을 거절했습니다.', en:'They refused the recording.' },
  rcGaveUp:   { kr:'녹음을 그만두었습니다.', en:'Recording was called off.' },
  rcOn:       { kr:'🔴 녹음 중 · {n}일 뒤 지워집니다',
                en:'🔴 Recording · deleted after {n} days' },
  rcOnVid:    { kr:'🔴 녹화 중 · {n}일 뒤 지워집니다 · 최대 14분',
                en:'🔴 Recording video · deleted after {n} days · up to 14 min' },
  rcFull:     { kr:'녹화가 한도에 닿아 저장했습니다. (약 14분)',
                en:'Reached the size limit and saved. (about 14 min)' },
  rcAskVid:   { kr:'이 영상통화를 녹화합니다', en:'Record this video call' },
  rcAskVidN:  { kr:'상대 얼굴과 두 분의 목소리가 담깁니다. 한 번에 14분까지 담깁니다.',
                en:'Their video and both voices are captured, up to 14 minutes.' },
  rcGotVid:   { kr:'{who}님이 이 영상통화를 녹화하려고 합니다.\n{n}일 동안 보관됩니다.',
                en:'{who} wants to record this video call.\nIt would be kept for {n} days.' },
  rcGotV1:    { kr:'상대 얼굴과 두 분의 목소리가 담깁니다',
                en:'Their video and both voices are captured' },
  rcPlayVid:  { kr:'🔴 녹화 보기', en:'🔴 Play video' },
  rcStop:     { kr:'녹음 멈추기', en:'Stop recording' },
  rcStopped:  { kr:'녹음을 멈췄습니다.', en:'Recording stopped.' },
  rcSaved:    { kr:'녹음을 저장했습니다. 통화기록에서 들으실 수 있습니다.',
                en:'Saved. You can listen from the call log.' },
  rcFailed:   { kr:'녹음을 저장하지 못했습니다.', en:'Could not save the recording.' },
  rcWaiting:  { kr:'상대의 답을 기다리는 중…', en:'Waiting for their answer…' },
  rcNoSupport:{ kr:'이 폰에서는 녹음을 쓸 수 없습니다.',
                en:'Recording is not available on this device.' },

  /* 통화기록에서 */
  rcPlay:     { kr:'🔴 녹음 듣기', en:'🔴 Play recording' },
  rcLeft:     { kr:'{n}일 뒤 지워집니다', en:'Deleted in {n} days' },
  rcDel:      { kr:'녹음 지우기', en:'Delete recording' },
  rcDownload: { kr:'폰에 내려받기', en:'Save to phone' },
  rcDownStarted:{ kr:'받는 중입니다. 다 받으면 알림이 뜨고, 폰의 다운로드 폴더에 들어갑니다.',
                  en:'Downloading. You will get a notification, and the file lands in Downloads.' },
  rcDownNoApp:{ kr:'이 앱 판에서는 내려받기가 안 됩니다.\n브라우저(삼성 인터넷·크롬)에서 열면 받으실 수 있습니다.',
                en:'This app version cannot download.\nOpen it in a browser instead.' },

  /* 🔴 2026-09-19 — 곧 지워질 녹음 */
  exBar1:     { kr:'녹음이 {d}일 뒤 지워집니다', en:'A recording is deleted in {d} days' },
  exBarN:     { kr:'녹음 {n}건이 곧 지워집니다 (가장 빠른 것 {d}일)',
                en:'{n} recordings are being deleted soon (soonest in {d} days)' },
  exSee:      { kr:'보기', en:'View' },
  rcDelAsk:   { kr:'이 녹음을 지울까요?\n두 분 모두에게서 사라지고 되돌릴 수 없습니다.',
                en:'Delete this recording?\nIt disappears for both of you and cannot be undone.' },
  glNone:     { kr:'이 분은 아직 갤러리를 만들지 않았습니다.',
                en:'This person has not set up a gallery yet.' },

  /* 🔴 2026-09-17 — 연락처에 최근 대화 보이기 */
  pvTitle:   { kr:'연락처에 최근 대화 보이기', en:'Show recent messages in contacts' },
  pvNote:    { kr:'끄면 이름만 보입니다. 옆 사람이 볼 수 있는 곳에서는 꺼두세요.',
               en:'When off, only names are shown. Keep it off where others can see your screen.' },
  pvOn:      { kr:'보이기', en:'Show' },
  pvOff:     { kr:'숨기기', en:'Hide' },
  pvLocked:  { kr:'🔒 잠긴 대화', en:'🔒 Encrypted' },
  pvMine:    { kr:'나: ', en:'You: ' },
  pvPhoto:   { kr:'📷 사진', en:'📷 Photo' },
  pvVideo:   { kr:'🎬 영상', en:'🎬 Video' },
  pvAudio:   { kr:'🎤 음성', en:'🎤 Voice' },
  pvFile:    { kr:'📎 파일', en:'📎 File' },
  pvHideOne: { kr:'이 사이만 가리기', en:'Hide for this contact' },
  pvShowOne: { kr:'이 사이도 보이기', en:'Show for this contact' },

  /* 🔴 2026-09-15 — 종이로 뿌릴 때의 경고 */
  prPaperWarn:{ kr:'⚠ 종이는 사진 찍혀 퍼질 수 있습니다. 만료 날짜를 짧게 잡고, 쓰임 횟수는 나눠줄 장수만큼만 두세요.',
               en:'⚠ Paper can be photographed and passed around. Set a short expiry and only as many uses as sheets you hand out.' },

  /* 앱 안에서는 인쇄가 안 됩니다 */
  prNoApp:   { kr:'앱에서는 인쇄가 안 됩니다', en:'Printing does not work inside the app' },
  prNoApp1:  { kr:'안드로이드 앱 화면은 인쇄 기능을 갖고 있지 않습니다. 브라우저나 PC 에서 열면 인쇄와 PDF 저장이 됩니다.',
               en:'The app view has no print support. Open it in a browser or on a PC to print or save a PDF.' },
  prNoApp2:  { kr:'아래 주소를 눌러 복사한 뒤, 삼성 인터넷이나 크롬에서 열어주세요.',
               en:'Copy the link below and open it in Samsung Internet or Chrome.' },
  prCopyUrl: { kr:'주소 복사하기', en:'Copy link' },

  /* 🔴 2026-09-15 — 전화를 받을 수 없는 상태 알림 */
  pshNone:   { kr:'이 폰은 지금 전화를 받을 수 없습니다',
               en:'This phone cannot receive calls right now' },
  pshFix:    { kr:'고치기', en:'Fix' },
  pshTrying: { kr:'하는 중…', en:'Working…' },
  pshOk:     { kr:'됐습니다. 이제 전화를 받을 수 있습니다.',
               en:'Done. You can receive calls now.' },
  pshSlow:   { kr:'조금 더 걸릴 수 있습니다. 잠시 뒤 화면을 새로 열어보세요.',
               en:'It may take a moment. Reopen this screen shortly.' },
  /* 🔴 2026-09-22 — 알림을 묻기 전 설명 */
  nfTitle:    { kr:'전화벨이 울리려면 알림이 필요합니다',
                en:'Notifications are what make your phone ring' },
  nfBody:     { kr:'부름은 전화 앱입니다. 알림을 켜두셔야 전화가 왔을 때 벨이 울리고 잠금화면에 뜹니다.\n꺼두시면 전화가 와도 모르고 지나갑니다.',
                en:'Burum is a phone. Notifications are how your phone rings and shows calls on the lock screen.\nWith them off, calls arrive silently and you miss them.' },
  nfPoint1:   { kr:'전화 · 메시지에만 씁니다', en:'Used only for calls and messages' },
  nfPoint2:   { kr:'광고나 홍보 알림은 보내지 않습니다',
                en:'We never send ads or promotions' },
  nfGo:       { kr:'알림 켜기', en:'Turn on notifications' },
  nfOpen:     { kr:'설정에서 켜기', en:'Open settings' },
  nfLater:    { kr:'나중에', en:'Later' },

  pshOffAll:  { kr:'알림이 꺼져 있어 전화를 못 받습니다',
                en:'Notifications are off — you cannot receive calls' },
  pshOffCalls:{ kr:'전화 알림이 꺼져 있어 벨이 안 울립니다',
                en:'Call notifications are off — your phone will not ring' },
  pshOpen:    { kr:'설정 열기', en:'Open settings' },
  pshDenied: { kr:'알림이 꺼져 있습니다.\n설정 → 애플리케이션 → 부름 → 알림 을 켜주세요.',
               en:'Notifications are off.\nSettings → Apps → Burum → Notifications.' },
  pshWhy:    { kr:'전화를 받을 준비가 안 됐습니다. 이유는 이렇습니다.',
               en:'Could not get ready to receive calls. Reason:' },

  /* 🔴 2026-09-16 — 계정을 바꿨을 때 */
  pshTook:   { kr:'이제 이 폰은 "{who}" 의 전화를 받습니다.\n한 폰은 한 계정의 전화만 받습니다.',
               en:'This phone now receives calls for "{who}".\nOne phone receives for one account.' },
  prGo:      { kr:'인쇄하기', en:'Print' },
  prHint:    { kr:'인쇄 창에서 "PDF 로 저장" 을 고르시면 파일로 받으실 수 있습니다.',
               en:'Choose "Save as PDF" in the print dialog to get a file.' },
  prOnce:    { kr:'⚠ 이 초대는 한 사람만 쓸 수 있습니다. 여럿에게 나눠주시려면 쓰임 횟수를 늘려 새로 만드세요.',
               en:'⚠ This invite is single-use. Make a new one with more uses to hand out.' },
  prFace:    { kr:'이 초대로 이어지면 상대는 저를 "{face}" 로 봅니다',
               en:'They will see me as "{face}"' },
  prScan:    { kr:'찍으면 앱이 없어도 열립니다', en:'Scan — works even without the app' },
  prNoTel:   { kr:'전화번호를 주고받지 않습니다', en:'No phone numbers exchanged' },
  prCodeCap: { kr:'초대 코드', en:'Invite code' },
  faceDelAsk:   { kr:'"{face}" 의 사진을 지웁니다.\n지우면 색 얼굴표로 돌아갑니다.',
                  en:'Remove the photo of "{face}". It will return to the colour mark.' },
  faceNote:     { kr:'이 사진은 이 별칭으로 이어진 분들이 봅니다.',
                  en:'People linked through this alias can see this photo.' },

  /* 🔴 2026-09-12 신설 — 부름 화면 (alias_phone.html)
     ⚠ 이름은 아직 정하는 중입니다. 여기 한 줄만 고치면 화면 제목이 바뀝니다.
       후보: 부름 · 드보크 · 여보세요 · 손짓 */
  /* 🔴 2026-09-21 — 앱 이름이 "부름" 이 되어, 안의 화면은 "걸기" 로 바꿨습니다.
     ⚠ 둘 다 "부름" 이면 "부름에서 부름을 누르세요" 가 됩니다. */
  phTitle:    { kr:'걸기', en:'Dial' },
  phSearch:   { kr:'이름으로 찾기', en:'Search by name' },
  phEmptySlot:{ kr:'비어 있음', en:'empty' },
  phPickWho:  { kr:'{n}번으로 누구를 넣을까요?', en:'Who goes in {n}?' },
  phEditOn:   { kr:'단축번호 바꾸기', en:'Edit speed dial' },
  phPadHead:  { kr:'단축다이얼', en:'Speed dial' },   // 🔴 2026-10-23 1 – 9 옆
  phEditOff:  { kr:'다 됐습니다', en:'Done' },
  phEditHint: { kr:'칸을 눌러 사람을 넣거나 비웁니다. 지금은 전화가 걸리지 않습니다.',
                en:'Tap a slot to set or clear it. Calls are paused while editing.' },
  phClear:    { kr:'이 번호 비우기', en:'Clear this number' },
  phNoPair:   { kr:'1:1 로 이어진 사람이 없습니다.', en:'No one-to-one contacts yet.' },
  phEmpty:    { kr:'아직 이어진 사람이 없습니다.', en:'Nobody is connected yet.' },
  phNoMatch:  { kr:'찾는 이름이 없습니다.', en:'No matching name.' },
  phGoContacts:{ kr:'연락처로', en:'Contacts' },
  phRoomOnly: { kr:'방은 대화만 됩니다', en:'Rooms are chat only' },
  ariaCall:   { kr:'전화 걸기', en:'Call' },
  ariaMsg:    { kr:'메시지 보내기', en:'Message' },
};

/* ── 언어 ───────────────────────────────────────────────────────────
   저장해둔 것이 있으면 그것을, 없으면 기기 설정을 따릅니다.
   ⚠ 서버를 기다리면 화면이 잠깐 다른 언어로 번쩍입니다.
     그래서 기기에도 한 벌 남겨두고 그것으로 먼저 그립니다.
------------------------------------------------------------------ */
AL.LANG_KEY = 'alias_lang_v1';

AL.deviceLang = function(){
  return (navigator.language || 'ko').toLowerCase().indexOf('ko') === 0 ? 'kr' : 'en';
};

AL.resolveLang = function(pref){
  if (pref === 'kr' || pref === 'en') return pref;
  return AL.deviceLang();
};

AL.langPref = (function(){
  try { return localStorage.getItem(AL.LANG_KEY) || 'auto'; } catch (e) { return 'auto'; }
})();

AL.lang = AL.resolveLang(AL.langPref);

AL.setLang = async function(pref){
  AL.langPref = pref;
  AL.lang = AL.resolveLang(pref);
  try { localStorage.setItem(AL.LANG_KEY, pref); } catch (e) {}
  document.documentElement.setAttribute('lang', AL.lang === 'kr' ? 'ko' : 'en');
  AL.paintText();

  var sess = await AL.sb.auth.getSession();
  var uid = sess.data.session ? sess.data.session.user.id : null;
  if (!uid) return;
  var res = await AL.sb.from('account_settings')
    .upsert({ account_id: uid, lang: pref, updated_at: new Date().toISOString() },
            { onConflict: 'account_id' });
  if (res.error) throw res.error;
};

AL.t = function(key, vars){
  var row = AL.STR[key];
  if (!row || !row[AL.lang]) return '[[' + key + ']]';
  var s = AL.wafaBrand(row[AL.lang]);
  if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
};

/* 🔴 2026-11-21 와파 — 부름에서 가져온 화면 글자 속 「부름」을 「와파」로(조사도 맞춤).
     부름번호는 와파 번호와 헷갈리지 않게 「별칭 번호」로. 영어 Burum → WAFA.
     ⚠ 사람이 쓴 대화 내용은 건드리지 않습니다(화면 글자 · 처음 그려진 글자만). */
AL.wafaBrand = function(s){
  if (typeof s !== 'string' || (s.indexOf('부름') < 0 && s.indexOf('Burum') < 0)) return s;
  var J = { '은': '는', '는': '는', '을': '를', '를': '를', '이': '가', '가': '가', '과': '와', '와': '와', '으로': '로', '로': '로' };
  return s.replace(/부름번호/g, '별칭 번호')
          .replace(/부름(으로|은|을|과)/g, function(m, p){ return '와파' + J[p]; })
          .replace(/부름이(?![가-힣])/g, '와파가').replace(/부름이에요/g, '와파예요').replace(/부름이었/g, '와파였').replace(/부름이라/g, '와파라')
          .replace(/부름/g, '와파')
          .replace(/Burum numbers/g, 'alias numbers').replace(/Burum number/g, 'alias number')
          .replace(/BURUM/g, 'WAFA').replace(/Burum/g, 'WAFA');
};
(function(){
  /* 부름에서 가져온 화면(alias_ · sos · support)에 처음 그려진 글자 · 제목 · 안내 칸 */
  if (!/\/(alias_[a-z_]+|sos|support[a-z_]*)\.html/.test(location.pathname)) return;
  function walk(root){
    try {
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function(n){
        var p = n.parentNode && n.parentNode.nodeName;
        if (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA') return NodeFilter.FILTER_REJECT;
        return /부름|Burum/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP; } });
      var list = []; while (w.nextNode()) list.push(w.currentNode);
      list.forEach(function(n){ n.nodeValue = AL.wafaBrand(n.nodeValue); });
      root.querySelectorAll && root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(function(e){
        ['placeholder', 'title', 'aria-label'].forEach(function(a){ var v = e.getAttribute(a); if (v && /부름|Burum/.test(v)) e.setAttribute(a, AL.wafaBrand(v)); });
      });
      if (/부름|Burum/.test(document.title)) document.title = AL.wafaBrand(document.title);
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ walk(document.body); });
  else walk(document.body);
  /* 처음 2초 동안 화면이 그리는 글자(안내 · 빈 목록 등)도 — 대화 말풍선은 제외 */
  try {
    var mo = new MutationObserver(function(ms){ ms.forEach(function(m){ m.addedNodes.forEach(function(n){
      if (n.nodeType === 1 && !(n.closest && n.closest('.bubble,.msg,.msgs,#msgs,.chat-body,[data-mid]'))) walk(n); }); }); });
    var go = function(){ mo.observe(document.body, { childList: true, subtree: true }); setTimeout(function(){ mo.disconnect(); }, 2500); };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  } catch (e) {}
})();

AL.paintText = function(root){
  var scope = root || document;
  scope.querySelectorAll('[data-t]').forEach(function(el){
    el.textContent = AL.t(el.getAttribute('data-t'));
  });
  // 눈에 안 보이는 글자들 — 화면 읽어주는 기능이 이것을 읽습니다.
  scope.querySelectorAll('[data-t-aria]').forEach(function(el){
    el.setAttribute('aria-label', AL.t(el.getAttribute('data-t-aria')));
  });
  scope.querySelectorAll('[data-t-ph]').forEach(function(el){
    el.placeholder = AL.t(el.getAttribute('data-t-ph'));
  });
  if (!root) {
    var t = document.body.getAttribute('data-t-title');
    if (t) document.title = AL.t(t);
    document.documentElement.setAttribute('lang', AL.lang === 'kr' ? 'ko' : 'en');
  }
};


/* ── 로그인 ──────────────────────────────────────────────────────── */

/* 아이디 → 가짜 이메일.
   ⚠ Aliascall과 다릅니다. Aliascall은 못 쓰는 글자를 조용히 지웁니다.
     그러면 "김철수"와 "김.철.수"가 같은 계정이 됩니다. 여기서는 거부합니다. */
AL.NICK_OK = /^[a-z0-9가-힣_-]+$/;

AL.checkNick = function(raw){
  var n = (raw || '').trim().toLowerCase();
  if (n.length < 2)  return { ok:false, msg:AL.t('errNickShort') };
  if (n.length > 20) return { ok:false, msg:AL.t('errNickLong') };
  if (!AL.NICK_OK.test(n)) {
    var seen = {}, bad = [];
    n.split('').forEach(function(c){
      if (!AL.NICK_OK.test(c) && !seen[c]) { seen[c] = 1; bad.push(c); }
    });
    return { ok:false, msg:AL.t('errNickChar', { bad: bad.join(' ') }) };
  }
  return { ok:true, nick:n };
};

AL.nicknameToEmail = function(nick){
  return encodeURIComponent(nick) + '@u.alias.internal';
};

/* 로그인했는지 확인. 안 했으면 로그인 화면으로 보냅니다. */
AL.requireLogin = async function(){
  if (AL.keyProblem) { alert(AL.keyProblem); return null; }
  var res = await AL.sb.auth.getSession();

  /* 🔴🔴 2026-09-11 신설 — 앱이 "차갑게" 시작할 때 튕기던 문제

     앱이 죽었다 깨어나면 로그인 정보를 저장소에서 꺼내오는 데 잠깐
     걸립니다. 그 찰나에 물어보면 "로그인 안 됨" 으로 나옵니다.
     그러면 로그인 화면으로 갔다가, 거기서 로그인이 확인되어
     연락처 화면으로 보내집니다.

     증상 — 알림을 눌렀는데 통화화면이 번쩍하고 연락처로 돌아감.
            손님은 전화를 통째로 놓칩니다.

     → 없다고 곧바로 포기하지 않고 2초 동안 여덟 번 더 물어봅니다.
       진짜 로그아웃 상태면 2초 뒤에 그대로 로그인 화면으로 갑니다. */
  if (!res.data.session) {
    for (var i = 0; i < 8; i++) {
      await new Promise(function(r){ setTimeout(r, 250); });
      res = await AL.sb.auth.getSession();
      if (res.data.session) {
        console.log('[auth] 로그인 정보를 늦게 찾았습니다 (' + ((i + 1) * 250) + 'ms)');
        break;
      }
    }
  }

  if (!res.data.session) {
    /* 🔴🔴 2026-09-19 — 가던 길을 실어 보냅니다.

       무슨 일이 났나
         처음 오신 분이 **초대 링크**를 누르면 이렇게 됐습니다.
           링크 누름 → 로그인 안 됨 → 가입 화면 (코드를 잃어버림)
           → 가입 → 연락처로 → "어? 초대는?"
         그러면 보내신 분께 다시 물어봐야 합니다. 초대받은 분이
         제일 먼저 겪는 일이 이거면 안 됩니다.

       가입 화면은 ?next= 를 받을 준비가 되어 있었습니다(alias_auth.html).
       여기서 실어 보내지 않았을 뿐입니다.

       ⚠ 우리 화면 주소만 실어 보냅니다. 가입 화면이 한 번 더 검사하지만,
         여기서도 걸러야 합니다. 아무 주소나 실리면 남의 사이트로
         보내는 길이 열립니다. */
    var here = location.pathname.split('/').pop() + location.search;
    if (/^(alias_[a-z_]+|nureum(_[a-z_]+)?)\.html(\?|$)/.test(here) &&
        here.indexOf('alias_auth') !== 0) {
      location.href = 'alias_auth.html?next=' + encodeURIComponent(here);
    } else {
      location.href = 'alias_auth.html';
    }
    return null;
  }
  try { AL.askMyName(res.data.session.user); } catch (e) {}   // 🔴 2026-12-24 부름과 같이 — 기다리지 않습니다
  return res.data.session.user;
};

/* 🔴 2026-12-23 처음 오신 분께 「상대에게 보일 내 이름」 한 칸만 묻습니다.
   전에는 가입 뒤 「나」 화면까지 가서 별칭을 만들어야 했고, 그 전에는 초대를 받아도
   「별칭을 먼저 하나 만들어주세요」 로 막혔습니다.
   ⚠ 별칭이 하나도 없을 때만, 부름 메신저 화면에서만 뜹니다(누름 · 결제 · 관리 화면 제외).
   ⚠ 건너뛰기는 없습니다. 이어지는 상대에게 보일 이름이라 꼭 있어야 합니다. */
AL.askMyName = async function(user){
  if (!user || (!user.email && !user.phone)) return;   // 가입 없이 쓰는 누름 계정은 제외
  var pg = location.pathname.split('/').pop();
  if (!/^(alias_(contacts|me|phone|requests|number|invite|calls|room_new|join|link|chat|gcall)|burum_(temp|temp_chat|bcast))\.html$/.test(pg)) return;   // 와파: 번호로 쓰는 다이얼 · 첫 화면에서는 묻지 않고, 별칭을 쓰는 연락처 · 나 · 초대 화면에서만
  try { if (sessionStorage.getItem('al_named') === user.id) return; } catch (e) {}
  var have = [];
  try { have = await AL.loadAliases(); } catch (e) { return; }
  if (have.length) { try { sessionStorage.setItem('al_named', user.id); } catch (e) {} return; }
  if (document.getElementById('alNameAsk')) return;
  var EN = AL.lang === 'en';
  var ov = document.createElement('div');
  ov.id = 'alNameAsk';
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(6,10,16,.78);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box';
  ov.innerHTML =
    '<div style="width:100%;max-width:400px;background:#1B2430;color:#EAF0F7;border-radius:20px;padding:24px 20px;box-shadow:0 20px 60px rgba(0,0,0,.5);word-break:keep-all;font-family:inherit">' +
      '<div style="font-size:30px;margin:0 0 6px">👋</div>' +
      '<div style="font-size:20px;font-weight:800;line-height:1.4;margin:0 0 8px">' + (EN ? 'What name should people see?' : '상대에게 보일 내 이름을 정해 주세요') + '</div>' +
      '<div style="font-size:14px;line-height:1.7;opacity:.8;margin:0 0 16px">' + (EN
        ? 'People you connect with on Burum see this name instead of your ID. You can change it later in “Me”, or add different names for different people.'
        : '부름에서 이어지는 사람에게는 아이디 대신 이 이름이 보입니다. 나중에 「나」 화면에서 바꾸거나, 사람마다 다른 이름을 더 만들 수 있어요.') + '</div>' +
      '<input id="alNameIn" type="text" maxlength="20" autocomplete="off" placeholder="' + (EN ? 'e.g. Mike · Jenny’s dad' : '예: 김사장 · 철수아빠') + '" ' +
        'style="width:100%;box-sizing:border-box;padding:14px;border-radius:12px;font-size:17px;background:rgba(255,255,255,.07);color:inherit;border:1.5px solid rgba(143,227,176,.45);outline:none">' +
      '<div id="alNameErr" style="display:none;margin:10px 2px 0;font-size:13.5px;color:#FFB4B4"></div>' +
      '<button type="button" id="alNameGo" style="width:100%;margin:16px 0 0;padding:15px 0;border-radius:14px;font-size:16px;font-weight:800;cursor:pointer;background:#8FE3B0;color:#0E1621;border:0">' + (EN ? 'Start with this name' : '이 이름으로 시작') + '</button>' +
    '</div>';
  document.body.appendChild(ov);
  var inp = document.getElementById('alNameIn'), go = document.getElementById('alNameGo'), er = document.getElementById('alNameErr');
  setTimeout(function(){ try { inp.focus(); } catch (e) {} }, 200);
  async function save(){
    er.style.display = 'none';
    go.disabled = true;
    try {
      await AL.createAlias(inp.value, []);
      try { sessionStorage.setItem('al_named', user.id); } catch (e) {}
      AL._faceMap = null;
      location.reload();   // 화면들이 별칭을 처음부터 다시 읽게 합니다
    } catch (e) {
      er.textContent = (e && e.message) || String(e);
      er.style.display = 'block';
      go.disabled = false;
    }
  }
  go.addEventListener('click', save);
  inp.addEventListener('keydown', function(e){ if (e.key === 'Enter') save(); });
};

AL.signOut = async function(){
  await AL.sb.auth.signOut();
  location.href = 'alias_auth.html';
};


/* ── 복구 코드 ────────────────────────────────────────────────────
   헷갈리는 글자(0 O 1 I L)를 뺀 31글자에서 16자. 31^16 ≈ 2^79.
------------------------------------------------------------------ */
AL.CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

AL.makeRecoveryCode = function(){
  var buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  var out = '';
  for (var i = 0; i < 16; i++) {
    out += AL.CODE_ALPHABET[buf[i] % AL.CODE_ALPHABET.length];
    if (i % 4 === 3 && i !== 15) out += '-';
  }
  return out;
};

AL.hashRecoveryCode = async function(code){
  var flat = code.replace(/-/g, '').toUpperCase();
  var bytes = new TextEncoder().encode('alias-recovery-v1:' + flat);
  var digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map(function(b){ return b.toString(16).padStart(2, '0'); }).join('');
};


/* ── 별칭 ────────────────────────────────────────────────────────── */
/* 별칭 하나 만들기. 첫 별칭은 자동으로 기본이 됩니다.
   ⚠ 나 화면과 고르개 두 곳에서 씁니다. 규칙이 갈리면 안 되니 여기 한 번만 둡니다. */
AL.createAlias = async function(name, existing){
  var n = (name || '').trim();
  if (n.length < 1 || n.length > 20) throw new Error(AL.t('errAliasName'));
  var have = existing || await AL.loadAliases();
  if (have.some(function(a){ return a.display_name === n; })) throw new Error(AL.t('errAliasDup'));

  var sess = await AL.sb.auth.getSession();
  var uid = sess.data.session ? sess.data.session.user.id : null;
  if (!uid) throw new Error(AL.t('errNotLoggedIn'));

  var res = await AL.sb.from('personas')
    .insert({ account_id: uid, display_name: n, is_default: have.length === 0 })
    .select('id, display_name, is_default, avatar_url').single();
  if (res.error) throw res.error;
  return res.data;
};

AL.loadAliases = async function(){
  var res = await AL.sb.from('personas')
    /* 🔴 2026-09-13 — avatar_url 을 같이 가져옵니다.
       이게 빠져 있어서 "나" 화면 목록에만 사진이 안 나왔습니다.
       연락처는 따로 읽어(AL.myFaceMap) 잘 나왔고요. */
    .select('id, display_name, is_default, created_at, avatar_url')
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true });
  if (res.error) throw res.error;
  return res.data || [];
};


/* ── 잔손 ────────────────────────────────────────────────────────── */
/* 크기를 사람 말로.
   ⚠ media.js 가 아니라 여기 둡니다. 통화·설정 화면도 씁니다. */
AL.fmtBytes = function(n){
  n = Number(n) || 0;
  if (!n) return '0 B';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
};

AL.esc = function(s){
  return String(s == null ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
};

AL.fmtDate = function(iso){
  if (!iso) return '';
  var d = new Date(iso);
  return d.toLocaleDateString(AL.lang === 'kr' ? 'ko-KR' : 'en-US',
    { year:'numeric', month:'numeric', day:'numeric' });
};

/* 연결 시각은 초까지 보여줘야 합니다. 같은 사람과 여러 번 이어지면
   날짜만으로는 세 줄이 똑같아 보입니다. */
AL.fmtDateTime = function(iso){
  if (!iso) return '';
  var d = new Date(iso);
  var p = function(n){ return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()) + ' ' +
         p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
};

/* 목록에 쓰는 짧은 시각. 오늘이면 시:분, 어제면 "어제", 그 앞은 날짜. */
/* 🔴🔴 2026-09-12 신설 — 월일 시분까지 다 보여줍니다.

   왜 필요한가
     연락처에서 같은 상대와 여러 번 이어지면 "연결한 시각으로 구별하세요"
     라고 안내하면서, 정작 날짜는 "어제" 라고만 적었습니다.
     같은 사람 셋이 다 "어제" 면 누구라도 못 고릅니다.
     안내문이 요구하는 정보를 화면이 안 주고 있었습니다.

   fmtShort 는 대화 목록처럼 "언제쯤인지" 만 알면 되는 곳에 그대로 씁니다.
   여기는 **구별해야 하는 곳**이라 다릅니다.

     오늘이면      20:33
     올해면        9/11 20:33
     지난해면      2025. 9/11 20:33
*/
AL.fmtWhen = function(iso){
  if (!iso) return '';
  var d = new Date(iso), now = new Date();
  var p = function(n){ return String(n).padStart(2,'0'); };
  var hm = p(d.getHours()) + ':' + p(d.getMinutes());
  var md = (d.getMonth()+1) + '/' + d.getDate();

  var sameDay = d.getFullYear()===now.getFullYear() &&
                d.getMonth()===now.getMonth() && d.getDate()===now.getDate();
  if (sameDay) return hm;

  if (d.getFullYear() !== now.getFullYear()) {
    return d.getFullYear() + '. ' + md + ' ' + hm;
  }
  return md + ' ' + hm;
};

/* 🔴 2026-11-29 — 통화 기록용. 오늘 통화가 시각만 보여 "오늘 기록이 없다" 로 읽혔습니다.
   오늘 06:23 · 어제 21:10 · 11/15 14:02 · 2025. 11/15 14:02 */
AL.fmtCall = function(iso){
  if (!iso) return '';
  var d = new Date(iso), now = new Date(), en = AL.lang === 'en';
  var p = function(n){ return String(n).padStart(2,'0'); };
  var hm = p(d.getHours()) + ':' + p(d.getMinutes());
  var same = function(a,b){ return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); };
  if (same(d, now)) return (en ? 'Today ' : '오늘 ') + hm;
  var y = new Date(now); y.setDate(y.getDate()-1);
  if (same(d, y)) return (en ? 'Yesterday ' : '어제 ') + hm;
  var md = (d.getMonth()+1) + '/' + d.getDate();
  return (d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '. ' : '') + md + ' ' + hm;
};

AL.fmtShort = function(iso){
  if (!iso) return '';
  var d = new Date(iso), now = new Date();
  var p = function(n){ return String(n).padStart(2,'0'); };
  var sameDay = function(a,b){
    return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
  };
  if (sameDay(d, now)) return p(d.getHours()) + ':' + p(d.getMinutes());
  var y = new Date(now); y.setDate(y.getDate()-1);
  if (sameDay(d, y)) return AL.lang === 'kr' ? '어제' : 'Yesterday';
  return (d.getMonth()+1) + '/' + d.getDate();
};

/* 얼굴 동그라미에 넣을 첫 글자 */
AL.initial = function(name){
  return (name || '?').trim().charAt(0) || '?';
};

/* =====================================================================
   🔴🔴 2026-09-13 신설 — 별칭마다 다른 얼굴표

   왜 필요한가
     이 앱의 핵심은 **관계마다 다른 내가 된다**는 것입니다.
     그런데 지금은 별칭이 글자 하나로만 구별됩니다.
     "개인용" 은 개, "업무용" 은 업. 머리로는 알아도 눈에는 안 들어옵니다.

     색과 모양이 갈리면 **설명 없이도** 이 앱이 무엇인지 전해집니다.
     연락처를 열었을 때 색이 나뉘어 있으면 "아, 나를 여러 개로 쓰는구나"
     가 한눈에 보입니다.

   왜 사진이 아니라 색·모양이 먼저인가
     ① 손님이 아무것도 안 해도 바로 됩니다
     ② **얼굴 사진은 가장 확실한 신분증**입니다. 업무용과 개인용에 같은
        얼굴을 넣으면 두 관계가 같은 사람임이 드러나, 별칭을 나눈 의미가
        사라집니다. 사진은 "알고 고르는" 선택으로 두는 게 맞습니다.

   어떻게 정하나
     이름에서 숫자를 뽑아 색 12가지 · 모양 4가지 중에 고릅니다.
     같은 이름이면 **언제 어느 폰에서 봐도 같은 얼굴표**가 나옵니다.
     서버에 아무것도 저장하지 않습니다.

   ⚠ 나중에 personas.avatar_url 에 사진이 들어오면 그것이 우선입니다.
     이 얼굴표는 사진이 없을 때의 기본값입니다.
   ===================================================================== */

/* 이름 → 늘 같은 숫자. 짧고 빠르면 충분합니다. */
AL._faceHash = function(name){
  var s = String(name || '?'), h = 0;
  for (var i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
};

/* 색 열둘 · 모양 넷 = 마흔여덟 가지.
   ⚠ 어두운 테마와 밝은 테마 양쪽에서 읽혀야 해서
     바탕은 옅게, 글씨는 진하게 같은 색조로 씁니다. */
AL.FACE_HUES = [4, 28, 45, 72, 100, 145, 170, 195, 220, 260, 290, 325];
AL.FACE_SHAPES = [
  '50%',                    // 동그라미
  '30%',                    // 둥근 네모
  '50% 14% 50% 14%',        // 잎사귀
  '14% 50% 14% 50%',        // 반대 잎사귀
];

AL.faceStyle = function(name){
  var h = AL._faceHash(name);
  var hue = AL.FACE_HUES[h % AL.FACE_HUES.length];
  var shape = AL.FACE_SHAPES[(h >> 4) % AL.FACE_SHAPES.length];
  return {
    hue: hue,
    bg: 'hsla(' + hue + ',62%,52%,.22)',
    fg: 'hsl(' + hue + ',72%,68%)',
    line: 'hsla(' + hue + ',62%,58%,.45)',
    radius: shape,
  };
};

/* HTML 문자열을 만들 때 쓰는 style="..." 조각입니다. */
/* radius 를 주면 그 형태로(🔴 2026-10-21 연락처: 1:1 '50%' · 단체방 '30%') */
AL.faceAttr = function(name, radius){
  var f = AL.faceStyle(name);
  /* 🔴 2026-10-21 --fh: 밝은 바탕(주간 · 흰색)에서 글씨를 진하게 칠하려고 색조를 넘깁니다(alias_theme.css) */
  return ' style="--fh:' + f.hue + ';background:' + f.bg + ';color:' + f.fg +
         ';border:1px solid ' + f.line + ';border-radius:' + (radius || f.radius) + '"';
};

/* =====================================================================
   🔴🔴 2026-09-13 신설 — 별칭 사진 (프로필)

   ⚠ 사진은 **별칭마다 따로**입니다. 계정에 하나가 아닙니다.
     personas 표의 줄마다 avatar_url 칸이 따로 있습니다.
       개인용 → 강아지 사진   (어머니가 봅니다)
       업무용 → 넥타이 사진   (거래처가 봅니다)
     같은 나인데 상대마다 다른 사진 — 이 제품의 핵심이 눈에 보이는 자리입니다.

   ⚠ 서랍(버킷)이 비공개입니다. 그래서 볼 때마다 시한부 주소를 받아야
     합니다. 같은 사진을 자꾸 받지 않게 50분 동안 기억해 둡니다.

   ⚠ 정책이 "나와 이어진 사람의 것만" 으로 막고 있습니다.
     관계를 끊으면 상대는 더 이상 못 봅니다.
     다만 **이미 본 사진을 폰에 저장해뒀다면 어쩔 수 없습니다.**
     그래서 올리기 전에 반드시 경고합니다.
   ===================================================================== */
AL.FACE_BUCKET = 'alias-faces';
AL._faceUrls = {};

/* 사진 주소를 받아옵니다. 없으면 null 을 돌려줍니다(그러면 색 얼굴표를 씁니다). */
AL.faceUrl = async function(path){
  if (!path) return null;
  var now = Date.now();
  var hit = AL._faceUrls[path];
  if (hit && hit.until > now) return hit.url;   // url 이 null 이면 "없음" 을 기억한 것
  try {
    var res = await AL.sb.storage.from(AL.FACE_BUCKET).createSignedUrl(path, 3600);
    if (res.error) throw res.error;
    AL._faceUrls[path] = { url: res.data.signedUrl, until: now + 50 * 60 * 1000 };
    return res.data.signedUrl;
  } catch (e) {
    /* 🔴 2026-09-16 — 이유를 그대로 남깁니다.
       "이어진 사람의 얼굴만 봅니다" 정책에 막히면 여기로 옵니다.
       그때는 관계가 끊겼거나(status='closed') 정책이 잘못된 것입니다. */
    var msg = (e && e.message) || String(e);
    console.warn('[face] 사진 주소를 못 받았습니다: ' + path + ' — ' + msg);

    /* 🔴🔴 2026-09-17 — 파일이 없으면 **더 묻지 않습니다.**

       무슨 일이 났나
         DB(personas.avatar_url)에는 경로가 적혀 있는데 서랍에는 파일이
         없었습니다. 경로 형식을 바꾸면서 옛 파일이 사라진 것입니다.
         화면은 그것도 모르고 **줄을 그릴 때마다 서버에 물었습니다.**
           StorageApiError: Object not found

       ⚠ 없는 파일을 열 줄마다 매번 물으면 헛걸음이 쌓입니다.
         연락처에 스무 명이면 스무 번입니다.

       → 없다고 답한 경로는 잠시 기억해 두고 다시 안 묻습니다.
       ⚠ 지우지는 않습니다. 잠깐 서버가 흔들린 것일 수도 있으니까요.
         화면을 새로 열면 다시 물어봅니다. */
    if (String(msg).indexOf('not found') >= 0 ||
        String(msg).indexOf('Not Found') >= 0) {
      AL._faceUrls[path] = { url: null, until: now + 10 * 60 * 1000 };
    }
    return null;
  }
};

/* 목록에 있는 사진 주소를 한꺼번에 받아 화면에 붙입니다.
   ⚠ 요소에 data-face="경로" 를 달아두면 여기서 찾아 칠합니다.
     글자를 먼저 그려두고 사진은 오는 대로 덮어씁니다. 그래야 화면이
     비어 보이지 않습니다. */
AL.paintFaces = async function(root){
  var els = (root || document).querySelectorAll('[data-face]');
  var fail = 0;
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    var path = el.getAttribute('data-face');
    if (!path) continue;
    var url = await AL.faceUrl(path);
    if (!url) { fail++; continue; }
    el.style.backgroundImage = 'url("' + url + '")';
    el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center';
    el.textContent = '';                  // 글자를 지웁니다
  }
  /* 🔴 2026-09-16 — 못 가져온 게 있으면 남깁니다.
     사진이 안 보이는데 아무 말도 없으면 "사진이 없는 건지 못 가져온
     건지" 알 수가 없습니다(함정 76). */
  if (fail) console.warn('[face] 사진 ' + fail + '장을 못 가져왔습니다');
};

/* 사진을 올립니다.
   경로는 {내 계정번호}/{별칭번호}_{올린시각}.jpg 입니다.
   맨 앞 칸이 내 것인지만 보면 되므로 정책이 간단해집니다.

   🔴🔴 2026-09-13 — 왜 파일 이름에 시각을 붙이나

     처음에는 {별칭번호}.jpg 로 **늘 같은 자리에 덮어썼습니다.**
     그랬더니 **교체가 안 됐습니다.** 파일은 바뀌었는데 화면은 옛 사진이
     그대로 나왔습니다.

     주소가 같으면 폰도 서버도 "아까 받은 그 사진" 이라며 새로 안
     가져옵니다. 그림·소리 같은 것은 원래 그렇게 아껴 씁니다.

     → 올릴 때마다 이름을 다르게 합니다. 주소가 달라지니 반드시 새로
       받아옵니다. 대신 **옛 파일은 손으로 지워야** 합니다. 안 그러면
       서랍에 쓰레기가 쌓입니다.

   ⚠ 옛것을 먼저 지우면 안 됩니다. 올리다 실패하면 사진이 통째로
     사라집니다. **새것을 올리고 기록을 바꾼 뒤에** 옛것을 지웁니다. */
AL.uploadFace = async function(personaId, file, oldPath){
  var sess = await AL.sb.auth.getSession();
  var uid = sess.data.session && sess.data.session.user.id;
  if (!uid) throw new Error(AL.t('errNotLoggedIn'));

  var small = await AL.compressImage(file, 480, 0.85);   // 동그라미 크기면 충분합니다
  if (small.size > 2 * 1024 * 1024) throw new Error(AL.t('faceTooBig'));

  var path = uid + '/' + personaId + '_' + Date.now() + '.jpg';

  var up = await AL.sb.storage.from(AL.FACE_BUCKET)
    .upload(path, small, { contentType: 'image/jpeg', upsert: false });
  if (up.error) throw up.error;

  var res = await AL.sb.from('personas')
    .update({ avatar_url: path }).eq('id', personaId).select('id');
  if (res.error) throw res.error;
  if (!res.data || !res.data.length) throw new Error(AL.t('errNoRows'));

  /* 여기까지 왔으면 새 사진이 자리를 잡았습니다. 이제 옛것을 치웁니다. */
  if (oldPath && oldPath !== path) {
    try { await AL.sb.storage.from(AL.FACE_BUCKET).remove([oldPath]); }
    catch (e) { console.warn('[face] 옛 사진을 못 지웠습니다', e); }
    delete AL._faceUrls[oldPath];
  }

  AL._faceMap = null;            // 이름→사진 표를 다시 읽게 합니다
  return path;
};

AL.removeFace = async function(personaId, path){
  try {
    if (path) await AL.sb.storage.from(AL.FACE_BUCKET).remove([path]);
  } catch (e) { /* 파일이 없어도 칸은 비웁니다 */ }
  var res = await AL.sb.from('personas')
    .update({ avatar_url: null }).eq('id', personaId).select('id');
  if (res.error) throw res.error;
  if (path) delete AL._faceUrls[path];
  AL._faceMap = null;
};

/* =====================================================================
   🔴🔴 2026-09-14 신설 — 이용권 (구독)

   손님이 지금 쓸 수 있는지 묻고, 안 되면 알려줍니다.

     받기 · 읽기 · 끊기 · 차단     늘 됩니다   ← 돈과 상관없습니다
     보내기 · 걸기 · 초대 · 별칭   이용권 필요

   ⚠ 왜 받기는 늘 되게 두나
     휴대폰 요금을 안 내면 발신은 막히지만 수신은 됩니다. 그래야 상대가
     계속 말을 걸고, 손님은 답을 못 해 아쉬워집니다. 관계가 살아 있으니
     돌아올 자리도 남습니다. 끊어버리면 그 사람이 초대한 상대까지 같이
     사라집니다.

   ⚠ 끊기와 차단은 절대 막지 마세요
     이 앱이 파는 것이 "끊을 수 있는 연결" 입니다. 돈으로 그걸 막으면
     약속을 어기는 것입니다. 안전에 관한 것도 마찬가지입니다.
   ===================================================================== */
AL._plan = null;

AL.myPlan = async function(force){
  if (AL._plan && !force) return AL._plan;
  try {
    var res = await AL.sb.rpc('my_plan');
    if (res.error) throw res.error;
    AL._plan = (res.data || [])[0] ||
               { state: 'expired', active: false, bonus_ready: false };
  } catch (e) {
    /* ⚠ 못 읽으면 **쓸 수 있는 쪽**으로 둡니다.
       서버가 잠깐 흔들렸다고 손님이 갑자기 말을 못 하게 되면 안 됩니다.
       돈 몇 푼보다 신뢰가 큽니다. 진짜 막는 것은 나중에 서버가 합니다. */
    console.warn('[plan] 이용권을 못 읽었습니다 — 일단 쓸 수 있게 둡니다', e);
    AL._plan = { state: 'unknown', active: true, bonus_ready: false };
  }
  return AL._plan;
};

AL.planDaysLeft = function(p){
  if (!p || !p.until) return 0;
  var ms = new Date(p.until).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86400000));
};

/* 쓸 수 있으면 true. 아니면 안내를 띄우고 false. */
AL.requirePlan = async function(linkId){
  var p = await AL.myPlan();
  if (p.active !== false) return true;
  /* 🔴 2026-10-30 — 누름 라인은 라인 이용권으로 씁니다(부름 이용권이 없어도 보내기 · 통화 가능) */
  if (linkId) {
    try { var nu = await AL.sb.rpc('nureum_link_ok', { p_link: linkId }); if (nu && nu.data === true) return true; } catch (e) {}
  }
  AL.needPlan();
  return false;
};

/* ── 화면 위 띠 ──────────────────────────────────────────────────
   ⚠ 이용권이 멀쩡하면 아무것도 안 보입니다. 평소에 화면을 차지하면 안 됩니다.
   ⚠ 체험 중에는 **"지금 사면 1개월 더"** 를 계속 알립니다.
     이게 손님이 만드신 장치의 핵심입니다. 체험이 끝난 뒤에 알리면 늦습니다. */
AL._planCss = function(){
  if (document.getElementById('planCss')) return;
  var st = document.createElement('style');
  st.id = 'planCss';
  st.textContent =
    '#planBar{display:flex;align-items:center;gap:10px;margin:0 0 12px;' +
      'padding:11px 14px;border-radius:12px;font-size:13.5px;line-height:1.5;' +
      'font-weight:600;word-break:keep-all}' +
    '#planBar.trial{background:rgba(143,227,176,.14);color:#8FE3B0;' +
      'border:1px solid rgba(143,227,176,.35)}' +
    '#planBar.over{background:rgba(242,201,76,.15);color:#F2C94C;' +
      'border:1px solid rgba(242,201,76,.4)}' +
    /* 🔴 2026-09-20 — 잘 쓰고 계신 분께는 조용하게.
       ⚠ 체험·만료와 같은 세기로 띄우면 광고가 됩니다. */
    '#planBar.calm{background:rgba(255,255,255,.05);color:inherit;opacity:.72;' +
      'font-weight:600;font-size:12.5px;padding:9px 13px;' +
      'border:1px solid rgba(255,255,255,.1)}' +
    '#planBar.calm a{font-size:12px;padding:6px 12px}' +
    '#planBar span{flex:1}' +
    '#planBar a{flex:0 0 auto;padding:8px 14px;border-radius:999px;' +
      'text-decoration:none;font-weight:700;font-size:13px;' +
      'background:rgba(255,255,255,.14);color:inherit;' +
      'border:1px solid currentColor}' +
    '#planBg{display:none;position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.6)}' +
    '#planBox{display:none;position:fixed;z-index:91;left:50%;top:50%;' +
      'transform:translate(-50%,-50%);width:min(400px,88vw);padding:22px;' +
      'border-radius:18px;background:#1B2430;color:#DDE5F0;' +
      'border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 44px rgba(0,0,0,.6)}' +
    '#planBox h3{margin:0 0 12px;font-size:18px;font-weight:800}' +
    '#planBox p{margin:0 0 10px;font-size:14.5px;line-height:1.75}' +
    '#planBox .ok{margin:14px 0 18px;padding:11px 14px;border-radius:11px;' +
      'font-size:13.5px;line-height:1.65;background:rgba(143,227,176,.14);color:#8FE3B0}' +
    '#planBox .fb{display:flex;gap:10px}' +
    '#planBox .fb button,#planBox .fb a{flex:1;margin:0;padding:14px 0;' +
      'border-radius:12px;font-size:15px;font-weight:700;cursor:pointer;' +
      'text-align:center;text-decoration:none;' +
      'background:rgba(255,255,255,.08);color:#DDE5F0;' +
      'border:1px solid rgba(255,255,255,.18)}' +
    '#planBox .fb a{background:rgba(143,227,176,.22);color:#8FE3B0;' +
      'border-color:rgba(143,227,176,.45)}';
  document.head.appendChild(st);
};

/* =====================================================================
   🔴🔴 2026-09-15 신설 — "이 폰은 전화를 받을 수 있는가"

   무슨 일이 났나
     B 폰이 기기 번호를 안 올려서 전화가 안 왔습니다. 그런데 화면에는
     아무 표시도 없었습니다. 콘솔에만 남아서 USB 를 꽂아야 알 수 있었죠.

   ⚠ 손님은 더 심합니다. 전화를 못 받는 줄도 모르고 지냅니다.
     상대는 계속 걸고, 손님은 왜 연락이 없나 싶습니다.
     **못 받는 상태라면 반드시 알려야 합니다.**

   무엇을 보는가
     내 계정에 push_token 이 있는 기기 줄이 하나라도 있는가.
     없으면 띠를 띄우고 [다시 시도] 를 줍니다.

   ⚠ 브라우저에서는 아무것도 안 합니다. PC 로 쓰는 분에게는
     원래 푸시가 없습니다.
   ===================================================================== */
/* 🔴🔴 2026-09-22 신설 — 알림이 꺼져 있는가

   ⚠ 앱을 깔고 손님이 알림을 꺼두면 **전화벨이 안 울립니다.** 그런데
     본인은 모릅니다. 서버에 기기 번호가 남아 있어서 지금까지는
     "괜찮다" 고 잘못 판단했습니다(2026-09-22 발견).
   ⚠ 앱 알림 전체와 그중 "전화" 알림을 따로 봅니다. 앱 알림은 켜두고
     전화만 끄는 일이 있습니다.
   ⚠ 옛 APK 에는 이 창구가 없습니다. 없으면 모르는 것으로 두고 넘어갑니다. */
AL.alertsBlocked = function(){
  try {
    if (!window.AliasNative) return false;
    if (typeof AliasNative.notificationsOn === 'function' && !AliasNative.notificationsOn()) {
      return 'all';
    }
    if (typeof AliasNative.callChannelOn === 'function' && !AliasNative.callChannelOn()) {
      return 'calls';
    }
  } catch (e) { console.warn('[push] 알림 상태를 못 물었습니다', e); }
  return false;
};

AL.pushReady = async function(){
  if (!AL.isNativeApp()) return true;          // 브라우저는 볼 것 없습니다
  /* 🔴 2026-09-22 — 번호가 있어도 알림이 꺼져 있으면 못 받습니다. */
  if (AL.alertsBlocked()) return false;
  try {
    var sess = await AL.sb.auth.getSession();
    if (!sess.data.session) return true;
    var uid = sess.data.session.user.id;
    var res = await AL.sb.from('devices')
      .select('id').eq('account_id', uid).not('push_token', 'is', null).limit(1);
    if (res.error) throw res.error;
    return !!(res.data && res.data.length);
  } catch (e) {
    console.warn('[push] 기기 줄을 못 읽었습니다', e);
    return true;   // 모르면 조용히 둡니다. 헛경고가 더 나쁩니다.
  }
};

AL.showPushBar = async function(){
  if (await AL.pushReady()) {
    var old = document.getElementById('pushBar');
    if (old) old.remove();
    return;
  }
  AL._planCss();
  var host = document.querySelector('.wrap') || document.body;
  var old2 = document.getElementById('pushBar');
  if (old2) old2.remove();

  /* 🔴 2026-09-22 — 왜 못 받는지에 따라 글씨와 단추가 달라집니다.
     ⚠ 알림이 꺼진 사람에게 "다시 받아오기" 를 눌러봐야 소용없습니다.
       설정 화면으로 데려다줘야 합니다. */
  var blocked = AL.alertsBlocked();

  var bar = document.createElement('div');
  bar.id = 'pushBar';
  bar.className = 'over';
  bar.innerHTML = '<span>' +
    AL.esc(AL.t(blocked === 'calls' ? 'pshOffCalls'
              : blocked ? 'pshOffAll' : 'pshNone')) + '</span>' +
    '<a href="#" id="pshFix">' +
    AL.esc(AL.t(blocked ? 'pshOpen' : 'pshFix')) + '</a>';
  bar.style.cssText =
    'display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:11px 14px;' +
    'border-radius:12px;font-size:13.5px;line-height:1.5;font-weight:600;' +
    'word-break:keep-all;background:rgba(255,120,120,.15);color:#FFB4B4;' +
    'border:1px solid rgba(255,120,120,.4)';
  var span = bar.querySelector('span'); span.style.flex = '1';
  var a = bar.querySelector('a');
  a.style.cssText = 'flex:0 0 auto;padding:8px 14px;border-radius:999px;' +
    'text-decoration:none;font-weight:700;font-size:13px;' +
    'background:rgba(255,255,255,.14);color:inherit;border:1px solid currentColor';

  host.insertBefore(bar, host.firstChild);

  a.addEventListener('click', async function(e){
    e.preventDefault();

    /* 알림이 꺼진 것이면 설정 화면을 열어드립니다. */
    if (blocked) {
      try {
        if (window.AliasNative && typeof AliasNative.openNotificationSettings === 'function') {
          AliasNative.openNotificationSettings();
          return;
        }
      } catch (e2) {}
      alert(AL.t('pshDenied'));
      return;
    }

    a.textContent = AL.t('pshTrying');
    AL._pushErr = '';

    /* 🔴 2026-09-15 — 옛 기억을 지우고 새로 받습니다.
       지워진 줄을 가리키는 옛 id 가 남아 있으면 그 줄을 고치려다
       아무 일도 안 일어납니다. */
    try { localStorage.removeItem(AL.DEVICE_ID_KEY); } catch (e2) {}

    var ok = await AL.registerPush();

    /* 번호가 오는 데 잠깐 걸립니다. 넉넉히 기다렸다 다시 봅니다. */
    setTimeout(async function(){
      if (await AL.pushReady()) {
        bar.remove();
        alert(AL.t('pshOk'));
        return;
      }
      a.textContent = AL.t('pshFix');
      /* ⚠ 이유가 있으면 그대로 보여줍니다. "조금 더 걸립니다" 만
         되풀이하면 손님도 저도 영영 원인을 모릅니다(함정 76). */
      if (AL._pushErr) {
        alert(AL.t('pshWhy') + '\n\n' + AL._pushErr);
      } else {
        alert(AL.t(ok ? 'pshSlow' : 'pshDenied'));
      }
    }, 4000);
  });
};

/* =====================================================================
   🔴🔴 2026-09-19 신설 — 곧 지워질 녹음 알리기

   왜 필요한가
     녹음은 90일이면 사라집니다. **말없이 지우면 손님이 잃은 줄도
     모릅니다.** 미리 알리고 내려받을 기회를 드려야 90일이 야박하지
     않습니다.

   ⚠ 푸시로도 보냅니다(alias-sweep). 다만 알림을 끄신 분은 못 보니
     앱을 열었을 때도 보이게 합니다. 두 겹입니다.

   ⚠ 3일 안쪽이면 **빨간색**으로 바뀝니다. 색이 바뀌면 "이제 정말
     얼마 안 남았구나" 를 압니다.
   ===================================================================== */
AL.showExpiringBar = async function(){
  var old = document.getElementById('expBar');
  if (old) old.remove();
  try {
    var res = await AL.sb.rpc('my_records_expiring');
    if (res.error) throw res.error;
    var rows = res.data || [];
    if (!rows.length) return;

    var min = rows.reduce(function(a, r){
      return Math.min(a, r.days_left == null ? 99 : r.days_left);
    }, 99);
    var urgent = (min <= 3);

    AL._planCss();
    var host = document.querySelector('.wrap') || document.body;
    var bar = document.createElement('div');
    bar.id = 'expBar';
    bar.innerHTML =
      '<span>' + AL.esc(AL.t(rows.length > 1 ? 'exBarN' : 'exBar1',
        { n: rows.length, d: min })) + '</span>' +
      '<a href="alias_calls.html">' + AL.esc(AL.t('exSee')) + '</a>';
    bar.style.cssText =
      'display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:11px 14px;' +
      'border-radius:12px;font-size:13.5px;line-height:1.5;font-weight:600;' +
      'word-break:keep-all;' +
      (urgent
        ? 'background:rgba(255,90,90,.15);color:#FFB4B4;border:1px solid rgba(255,90,90,.42)'
        : 'background:rgba(242,201,76,.14);color:#F2C94C;border:1px solid rgba(242,201,76,.38)');
    bar.querySelector('span').style.flex = '1';
    var a = bar.querySelector('a');
    a.style.cssText = 'flex:0 0 auto;padding:8px 14px;border-radius:999px;' +
      'text-decoration:none;font-weight:700;font-size:13px;' +
      'background:rgba(255,255,255,.14);color:inherit;border:1px solid currentColor';

    host.insertBefore(bar, host.firstChild);
  } catch (e) {
    /* ⚠ 못 읽어도 조용히 넘어갑니다. 헛경고가 더 나쁩니다. */
    console.warn('[exp] 곧 지워질 녹음을 못 읽었습니다', e);
  }
};

/* ⚠ where 를 주면 그 자리에 답니다. 안 주면 .wrap 맨 위입니다.
   대화창처럼 .wrap 이 없는 화면은 자리를 따로 정해줘야 합니다. */
/* =====================================================================
   🔴 2026-09-22 — 삭제를 신청한 계정이면 화면 위에 알립니다.

   ⚠ 7일 동안 모르고 쓰다가 지워지면 안 됩니다. 로그인할 때마다
     "○○ 에 지워집니다 [취소]" 가 떠야 합니다.
   ===================================================================== */
AL.showDeletionBar = async function(where){
  try {
    var res = await AL.sb.from('account_deletions').select('purge_at').maybeSingle();
    if (res.error || !res.data || !res.data.purge_at) return;

    var host = (typeof where === 'string' ? document.querySelector(where) : where)
               || document.querySelector('.wrap') || document.body;
    if (!host || document.getElementById('delBar')) return;

    var bar = document.createElement('div');
    bar.id = 'delBar';
    bar.style.cssText =
      'display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:12px 14px;' +
      'border-radius:12px;font-size:13.5px;font-weight:700;line-height:1.5;' +
      'word-break:keep-all;background:rgba(255,90,90,.15);color:#FFB4B4;' +
      'border:1px solid rgba(255,90,90,.45)';
    bar.innerHTML =
      '<span style="flex:1">' + AL.esc(AL.t('dlBar', { when: AL.fmtDate(res.data.purge_at) })) + '</span>' +
      '<a href="alias_delete.html" style="flex:0 0 auto;padding:8px 14px;border-radius:999px;' +
      'text-decoration:none;font-size:13px;background:rgba(255,255,255,.14);color:inherit;' +
      'border:1px solid currentColor">' + AL.esc(AL.t('dlCancel')) + '</a>';
    host.insertBefore(bar, host.firstChild);
  } catch (e) {
    console.warn('[delete] 삭제 예약을 못 읽었습니다', e);
  }
};

AL.showPlanBar = async function(where){
  var p = await AL.myPlan();

  /* 🔴🔴 2026-09-20 — 이용권이 살아 있어도 **늘 보여줍니다.**

     무엇이 잘못돼 있었나
       이용권이 있으면 띠가 아예 안 떴습니다. 그래서 **연장하러 갈
       길이 없었습니다.** 처음 살 때만 구매 화면에 갈 수 있고,
       그다음부터는 갈 데가 없었던 것이죠.

     ⚠ 다만 체험·만료 때와 **같은 세기로 보여주면 안 됩니다.**
       잘 쓰고 계신 분께 매번 눈에 띄는 띠를 띄우면 광고가 됩니다.
       조용한 한 줄로 둡니다.

     ⚠ 그리고 **끝이 가까워지면 다시 눈에 띄게** 합니다.
       30일 안쪽이면 노랑, 7일 안쪽이면 빨강입니다. */
  if (p.state === 'unknown') return;

  AL._planCss();
  var host = (typeof where === 'string' ? document.querySelector(where) : where)
             || document.querySelector('.wrap') || document.body;
  if (!host) return;
  var old = document.getElementById('planBar');
  if (old) old.remove();

  var bar = document.createElement('div');
  bar.id = 'planBar';
  var msg, cls, btn;
  var d = AL.planDaysLeft(p);

  if (p.state === 'trial') {
    cls = 'trial';
    msg = AL.t('plTrialLeft', { n: d });
    if (p.bonus_ready) msg += ' · ' + AL.t('plBonus');
    btn = AL.t('plBuy');

  } else if (p.state === 'paid') {
    /* 🔴 잘 쓰고 계신 분께는 조용한 한 줄. 다만 끝이 가까우면 눈에 띄게. */
    msg = AL.t('plUntilLeft', { when: AL.fmtDate(p.until), n: d });
    btn = AL.t('plExtend');
    cls = (d <= 7) ? 'over' : (d <= 30 ? 'trial' : 'calm');

  } else {
    cls = 'over';
    msg = AL.t('plOver');
    btn = AL.t('plBuy');
  }

  /* 🔴 2026-12-07 와파 — 구독은 자동 갱신이라 「n일 남음 · 연장」 대신 지금 상태 한 줄 + 와파 화면으로 (sql/13: 와파 구독도 이용권으로 인정) */
  var href = 'wafa_plan.html', en = AL.lang === 'en';
  if (p.state === 'paid') { cls = 'calm'; msg = en ? 'WAFA subscription active' : '와파 구독 중'; btn = en ? 'Usage' : '남은 양 보기'; href = 'wafa_usage.html'; }
  else if (p.state !== 'trial') { cls = 'over'; msg = en ? 'Subscribe to WAFA to make alias calls too' : '와파를 구독하시면 별칭 전화도 걸 수 있어요'; btn = en ? 'Plans' : '구독하기'; }
  bar.className = cls;
  bar.innerHTML = '<span>' + AL.esc(msg) + '</span>' +
    '<a href="' + href + '">' + AL.esc(btn) + '</a>';
  host.insertBefore(bar, host.firstChild);
  /* 🔴 2026-10-20 — 끝났으면 [⏳ 하루 연장] (내일까지 연장하겠다고 약속하면 하루 더) */
  if (cls === 'over' && p.state !== 'paid' && p.state !== 'trial') AL.graceButton(bar);
};

/* =====================================================================
   🔴🔴 2026-10-20 — "하루 연장" (통신사의 납부 약속 · 정지 유예와 같은 제도)
   이용권이 끝났을 때 "내일까지 연장(결제)하겠습니다" 에 동의하면 내일 밤 11:59 까지 그대로 씁니다.
   30일에 한 번. 서버(plan_grace_take)가 다시 확인합니다.
   ===================================================================== */
AL.graceInfo = async function(){
  try { var r = await AL.sb.rpc('plan_grace_info'); return (r && !r.error && r.data) || null; } catch (e) { return null; }
};
AL.graceButton = async function(host){
  var g = await AL.graceInfo();
  if (!g || !g.available || !host || host.querySelector('.graceBtn')) return;
  var en = AL.lang === 'en';
  var b = document.createElement('a');
  b.href = '#'; b.className = 'graceBtn';
  b.style.marginLeft = '6px';
  b.textContent = en ? '⏳ 1 more day' : '⏳ 하루 연장';
  b.addEventListener('click', function(e){ e.preventDefault(); AL.graceAsk(g); });
  host.appendChild(b);
};
AL.graceAsk = function(g){
  var en = AL.lang === 'en';
  var until = g && g.until_if_taken ? new Date(g.until_if_taken) : null;
  var day = until ? until.toLocaleDateString(en ? 'en-US' : 'ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }) : (en ? 'tomorrow' : '내일');
  var old = document.getElementById('graceBg'); if (old) old.remove();
  var old2 = document.getElementById('graceBox'); if (old2) old2.remove();
  var bg = document.createElement('div'); bg.id = 'graceBg';
  bg.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9998';
  var box = document.createElement('div'); box.id = 'graceBox';
  box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(400px,calc(100vw - 28px));z-index:9999;' +
    'border-radius:18px;padding:18px 16px;background:var(--raise,#182231);color:var(--text,#DDE5F0);border:1px solid rgba(128,128,128,.4);box-sizing:border-box;word-break:keep-all;line-height:1.6';
  box.innerHTML =
    '<div style="font-size:18px;font-weight:900;margin:0 0 8px">⏳ ' + (en ? 'One more day' : '하루 연장') + '</div>' +
    '<div style="font-size:14.5px;margin:0 0 12px">' + (en
      ? 'Your plan has ended. If you promise to renew by <b>' + AL.esc(day) + '</b>, you can keep using everything until <b>11:59 pm that day</b>.'
      : '이용권이 끝났습니다. <b>' + AL.esc(day) + '</b>까지 연장(결제)하겠다고 약속하시면, <b>그날 밤 11시 59분까지</b> 모든 기능을 그대로 쓰실 수 있습니다.') + '</div>' +
    '<label style="display:flex;gap:10px;align-items:flex-start;padding:11px 12px;border-radius:12px;background:rgba(242,201,76,.12);border:1px solid rgba(242,201,76,.5);font-size:14.5px;font-weight:700;cursor:pointer">' +
      '<input type="checkbox" id="graceAgree" style="width:20px;height:20px;margin:2px 0 0;flex:0 0 auto">' +
      '<span>' + (en ? 'I will renew my plan by ' + AL.esc(day) + '.' : AL.esc(day) + '까지 이용권을 연장(결제)하겠습니다.') + '</span></label>' +
    '<div style="font-size:12.5px;opacity:.75;margin:9px 2px 12px">' + (en
      ? 'Available once every 30 days. If you don\'t renew, it simply ends after that day — no charge.'
      : '30일에 한 번 쓸 수 있습니다. 연장하지 않으시면 그날이 지나 그대로 끝나며, 따로 돈이 나가지 않습니다.') + '</div>' +
    '<div id="graceMsg" style="font-size:13.5px;min-height:18px;margin:0 0 8px"></div>' +
    '<div style="display:flex;gap:8px">' +
      '<button type="button" id="graceNo" style="flex:1;margin:0;padding:13px;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.07);color:inherit;border:1px solid rgba(128,128,128,.4)">' + (en ? 'Cancel' : '취소') + '</button>' +
      '<button type="button" id="graceGo" style="flex:1.4;margin:0;padding:13px;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;background:#F2C94C;color:#1b1b1b;border:none">' + (en ? 'Get 1 more day' : '하루 연장 받기') + '</button>' +
    '</div>';
  document.body.appendChild(bg); document.body.appendChild(box);
  function close(){ bg.remove(); box.remove(); }
  bg.addEventListener('click', close);
  document.getElementById('graceNo').addEventListener('click', close);
  document.getElementById('graceGo').addEventListener('click', async function(){
    var msg = document.getElementById('graceMsg');
    if (!document.getElementById('graceAgree').checked) { msg.textContent = en ? 'Please tick the box first.' : '먼저 위 칸에 체크해 주세요.'; return; }
    this.disabled = true;
    var r = null;
    try { r = await AL.sb.rpc('plan_grace_take', { p_agree: true }); } catch (e) {}
    var d = (r && r.data) || {};
    if (!d.ok) {
      this.disabled = false;
      msg.textContent = d.error === 'used'
        ? (en ? 'Already used in the last 30 days.' : '최근 30일 안에 이미 쓰셨습니다.') + (d.next_at ? (en ? ' Next: ' : ' 다음 가능: ') + new Date(d.next_at).toLocaleDateString(en ? 'en-US' : 'ko-KR') : '')
        : d.error === 'not_expired' ? (en ? 'Your plan is still active.' : '이용권이 아직 살아 있습니다.')
        : (en ? 'Could not do it. Please try again.' : '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.');
      return;
    }
    close();
    try { AL._plan = null; await AL.myPlan(true); } catch (e) {}
    alert(en ? '✅ You can use everything until ' + new Date(d.until).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '. Please renew before then.'
             : '✅ ' + new Date(d.until).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '까지 그대로 쓰실 수 있습니다. 그 전에 연장해 주세요.');
    location.reload();
  });
};

AL.needPlan = function(){
  AL._planCss();
  if (!document.getElementById('planBg')) {
    var bg = document.createElement('div'); bg.id = 'planBg';
    var box = document.createElement('div'); box.id = 'planBox';
    document.body.appendChild(bg); document.body.appendChild(box);
    bg.addEventListener('click', function(){
      bg.style.display = 'none'; box.style.display = 'none';
    });
  }
  var bg2 = document.getElementById('planBg');
  var box2 = document.getElementById('planBox');
  box2.innerHTML =
    '<h3>' + AL.esc(AL.t('plNeedTtl')) + '</h3>' +
    '<p>' + AL.esc(AL.t('plNeed1')) + '</p>' +
    '<div class="ok">' + AL.esc(AL.t('plNeed2')) + '</div>' +
    '<div class="fb">' +
      '<button id="planNo">' + AL.esc(AL.t('close')) + '</button>' +
      '<a href="alias_buy.html">' + AL.esc(AL.t('plBuy')) + '</a>' +
    '</div>';
  bg2.style.display = 'block';
  box2.style.display = 'block';
  /* 🔴 2026-10-20 — 쓸 수 있으면 [⏳ 하루 연장] 도 */
  (async function(){
    var g = await AL.graceInfo();
    if (!g || !g.available) return;
    var fb = box2.querySelector('.fb'); if (!fb) return;
    var a = document.createElement('a'); a.href = '#';
    a.textContent = AL.lang === 'en' ? '⏳ 1 more day' : '⏳ 하루 연장';
    a.addEventListener('click', function(e){ e.preventDefault(); bg2.style.display = 'none'; box2.style.display = 'none'; AL.graceAsk(g); });
    fb.insertBefore(a, fb.lastChild);
  })();
  document.getElementById('planNo').addEventListener('click', function(){
    bg2.style.display = 'none'; box2.style.display = 'none';
  });
};

/* =====================================================================
   🔴🔴 2026-09-17 신설 — 연락처의 최근 대화 한 줄

   ⚠ 기본은 꺼져 있습니다. 이 앱은 번호를 감추려고 쓰는 앱이라,
     목록에 대화가 드러나면 옆 사람이 읽습니다.
     손님이 "나" 화면에서 켜야 보입니다.

   ⚠ 암호화된 관계는 내용을 못 가져옵니다. 서버가 못 읽으니까요.
     그런 줄은 "🔒 잠긴 대화" 로 그립니다.
   ===================================================================== */
AL.previewOn = async function(){
  try {
    var res = await AL.sb.from('account_settings').select('show_preview').maybeSingle();
    return !!(res.data && res.data.show_preview);
  } catch (e) { return false; }
};

AL.setPreview = async function(on){
  var sess = await AL.sb.auth.getSession();
  if (!sess.data.session) return false;
  var uid = sess.data.session.user.id;
  /* 줄이 없을 수도 있어 넣기와 고치기를 함께 합니다. */
  var res = await AL.sb.from('account_settings')
    .upsert({ account_id: uid, show_preview: !!on }, { onConflict: 'account_id' })
    .select('show_preview');
  if (res.error) { console.warn('[preview] 저장 실패', res.error); return false; }
  return true;
};

/* link_id → 한 줄. 한 번에 받아옵니다. */
AL.loadPreviews = async function(){
  try {
    var res = await AL.sb.rpc('my_last_messages');
    if (res.error) throw res.error;
    var map = {};
    (res.data || []).forEach(function(m){ map[m.link_id] = m; });
    return map;
  } catch (e) {
    console.warn('[preview] 최근 대화를 못 읽었습니다', e);
    return {};
  }
};

/* 한 줄을 사람이 읽을 글로 바꿉니다.
   ⚠ 사진·영상은 내용이 없으므로 종류로 적습니다.
   ⚠ 내가 보낸 것이면 앞에 "나: " 를 붙입니다. 누가 한 말인지 알아야
     쓸모가 있습니다. */
AL.previewText = function(m, mySideId){
  if (!m) return '';
  if (m.is_locked) return AL.t('pvLocked');

  var body = '';
  var t = m.message_type || 'text';
  if (t === 'photo') body = AL.t('pvPhoto');
  else if (t === 'video') body = AL.t('pvVideo');
  else if (t === 'audio') body = AL.t('pvAudio');
  else if (t === 'file') body = m.media_name || AL.t('pvFile');
  else body = (m.content || '').replace(/\s+/g, ' ').trim();

  if (!body) return '';
  var mine = (mySideId && m.sender_side_id === mySideId);
  return (mine ? AL.t('pvMine') : '') + body;
};

/* =====================================================================
   🔴🔴 2026-09-18 신설 — 갤러리

   무엇인가
     별칭마다 하나씩 있는 "내 공간" 입니다.
     대문글 · 사진·영상 · 배경음 · 유튜브를 담습니다.

   ⚠ 왜 별칭마다인가
     거래처에 보이는 나와 동창에게 보이는 나가 달라야 합니다.
     계정에 하나만 두면 이 앱의 약속이 깨집니다.

   ⚠ 누가 보나
     **그 별칭으로 이어진 사람만** 봅니다. 정책이 막습니다.
     거래처는 "업무용" 갤러리만 보고 "개인용" 은 있는 줄도 모릅니다.
   ===================================================================== */
AL.GALLERY_BUCKET = 'alias-gallery';
AL.MUSIC_BUCKET = 'alias-music';

/* 갤러리 한 채를 읽어옵니다. 없으면 빈 것을 돌려줍니다. */
AL.loadGallery = async function(personaId){
  var out = { headline: '', music_id: null, youtube_id: null,
              is_open: true, cover_path: null, cover_dim: 55, items: [] };
  try {
    var g = await AL.sb.from('galleries')
      .select('headline, music_id, youtube_id, is_open, cover_path, cover_dim')
      .eq('persona_id', personaId).maybeSingle();
    if (g.data) Object.assign(out, g.data);

    var it = await AL.sb.from('gallery_items')
      .select('id, kind, path, caption, bytes, w, h, sort')
      .eq('persona_id', personaId)
      .order('sort').order('created_at');
    out.items = it.data || [];
    /* 🔴 2026-10-21 배열(열 · 크기 · 모양) — 16_gallery_layout.sql 전이면 조용히 기본값 */
    try {
      var ly = await AL.sb.from('galleries').select('layout').eq('persona_id', personaId).maybeSingle();
      if (ly && !ly.error && ly.data) out.layout = ly.data.layout || null;
    } catch (e2) {}
  } catch (e) {
    console.warn('[gallery] 못 읽었습니다', e);
  }
  return out;
};

/* 갤러리 설정을 저장합니다. 줄이 없으면 만듭니다. */
AL.saveGallery = async function(personaId, patch){
  var sess = await AL.sb.auth.getSession();
  if (!sess.data.session) return '로그인이 풀렸습니다';
  var row = Object.assign({
    persona_id: personaId,
    account_id: sess.data.session.user.id,
    updated_at: new Date().toISOString(),
  }, patch);
  var res = await AL.sb.from('galleries')
    .upsert(row, { onConflict: 'persona_id' }).select('persona_id');
  if (res.error) {
    /* 🔴 2026-09-18 — 이유를 그대로 올려보냅니다.
       권한인지 칸 이름인지 화면에서 알 수 있어야 합니다. */
    console.error('[gallery] 저장 실패', res.error);
    return '저장 실패: ' + (res.error.message || res.error.code || '알 수 없음');
  }
  if (!res.data || !res.data.length) {
    /* ⚠ 정책이 막으면 오류 없이 0줄이 바뀝니다(함정 ⑦). */
    return '저장 실패: 아무 줄도 바뀌지 않았습니다 (정책 확인 필요)';
  }
  return true;
};

/* 사진·영상 올리기.
   경로는 {계정}/{별칭번호}/{시각}_{무작위}.{확장자} 입니다.
   ⚠ 두 번째 칸이 별칭 번호라, 서랍 정책이 "그 별칭과 이어졌는가" 를
     바로 볼 수 있습니다. 경로가 곧 권한입니다. */
AL.uploadGalleryItem = async function(personaId, file, onStep){
  var sess = await AL.sb.auth.getSession();
  if (!sess.data.session) throw new Error(AL.t('errNotLoggedIn'));
  var uid = sess.data.session.user.id;

  var kind = (file.type || '').indexOf('video/') === 0 ? 'video' : 'photo';
  var use = file;
  if (kind === 'photo') {
    if (onStep) onStep('compress');
    use = await AL.compressImage(file, 1600, 0.85);
  }

  /* ⚠ 저장 한도를 먼저 봅니다. 올리고 나서 막으면 헛수고입니다. */
  var used = await AL.storageUsed();
  var cap = await AL.storageCap();
  if (cap && used + use.size > cap) {
    throw new Error(AL.t('glFull', {
      used: AL.fmtBytes(used), cap: AL.fmtBytes(cap),
    }));
  }

  var dim = await AL.measureImage(use);
  var ext = (use.name.match(/\.([a-zA-Z0-9]+)$/) || [, 'bin'])[1].toLowerCase();
  var path = uid + '/' + personaId + '/' + Date.now() + '_' +
             Math.random().toString(36).slice(2, 8) + '.' + ext;

  if (onStep) onStep('upload');
  var up = await AL.sb.storage.from(AL.GALLERY_BUCKET)
    .upload(path, use, { contentType: use.type || 'application/octet-stream' });
  if (up.error) throw up.error;

  var ins = await AL.sb.from('gallery_items').insert({
    persona_id: personaId, account_id: uid,
    kind: kind, path: path, bytes: use.size,
    w: dim.w || null, h: dim.h || null,
    sort: Date.now() % 100000,
  }).select('id').single();
  if (ins.error) {
    /* ⚠ 표에 못 넣었으면 올린 파일도 치웁니다. 안 그러면 아무도
       모르는 파일이 서랍에 쌓입니다. */
    try { await AL.sb.storage.from(AL.GALLERY_BUCKET).remove([path]); } catch (e) {}
    throw ins.error;
  }
  return ins.data.id;
};

/* 🔴🔴 2026-09-19 신설 — 갤러리 사진 순서 바꾸기

   ⚠ 끌어다 놓기(드래그)는 폰에서 잘 안 됩니다. 스크롤과 헷갈려서
     사진이 딸려 움직이거나 화면이 같이 굴러갑니다. 어르신은 더
     어려우시고요. **화살표 두 개**가 확실합니다.

   ⚠ 두 줄의 sort 값을 맞바꿉니다. 한 줄만 고치면 값이 겹쳐
     순서가 뒤죽박죽이 됩니다. */
AL.swapGalleryOrder = async function(a, b){
  /* 🔴🔴 2026-09-19 고침 — upsert 로는 안 됩니다.

     순서만 담아 upsert 를 하면 DB 가 **새 줄을 만들려고** 합니다.
     그런데 persona_id · account_id · path 는 비울 수 없는 칸이라
     거기서 막힙니다. 그래서 조용히 아무 일도 안 일어났습니다.

     ⚠ **있는 줄을 고치는 것**이니 update 를 써야 합니다.
       upsert 는 "없으면 만들고 있으면 고친다" 인데, 만들 재료가
       없으면 만들 수가 없습니다. */
  var r1 = await AL.sb.from('gallery_items')
    .update({ sort: b.sort }).eq('id', a.id).select('id');
  if (r1.error) throw r1.error;

  var r2 = await AL.sb.from('gallery_items')
    .update({ sort: a.sort }).eq('id', b.id).select('id');
  if (r2.error) throw r2.error;

  /* ⚠ 정책이 막으면 오류 없이 0줄이 바뀝니다(함정 ⑦). 그것도 봅니다. */
  if (!r1.data.length || !r2.data.length) {
    throw new Error('순서를 못 바꿨습니다 (권한이나 정책을 확인하세요)');
  }
  return true;
};

/* 순서 값이 겹치거나 비어 있으면 0,1,2… 로 다시 매깁니다.
   ⚠ 올린 시각을 sort 로 쓰고 있어 값이 크고 들쭉날쭉합니다.
     맞바꾸기 전에 한 번 고르게 해두면 뒤탈이 없습니다. */
AL.renumberGallery = async function(personaId){
  try {
    var res = await AL.sb.from('gallery_items')
      .select('id, sort').eq('persona_id', personaId)
      .order('sort').order('created_at');
    var rows = res.data || [];
    if (!rows.length) return;

    /* ⚠ 여기도 update 여야 합니다. upsert 는 만들 재료가 없어 막힙니다. */
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].sort === i) continue;          // 이미 맞으면 건너뜁니다
      var up = await AL.sb.from('gallery_items')
        .update({ sort: i }).eq('id', rows[i].id);
      if (up.error) throw up.error;
    }
  } catch (e) { console.warn('[gallery] 순서 고르기 실패', e); }
};

/* =====================================================================
   🔴🔴 2026-09-19 신설 — 갤러리 배경 사진

   ⚠ **갤러리 화면에서만** 깔립니다. 다른 화면은 설정한 색 그대로입니다.
     대화창이나 연락처까지 바뀌면 글을 읽기 어려워집니다.

   ⚠ 배경은 크게 보이므로 조금 큼직하게 줄입니다(1600). 갤러리 안의
     작은 사진들(1600)과 같은 크기지만, 배경은 화면을 꽉 채우니
     더 줄이면 뭉개집니다.

   ⚠ 옛 배경을 지우는 순서 — 새것 올리기 → 기록 바꾸기 → 옛것 지우기.
     역순이면 새것이 실패했을 때 배경이 통째로 날아갑니다(함정 92).
   ===================================================================== */
AL.uploadCover = async function(personaId, file, oldPath){
  var sess = await AL.sb.auth.getSession();
  if (!sess.data.session) throw new Error(AL.t('errNotLoggedIn'));
  var uid = sess.data.session.user.id;

  var use = await AL.compressImage(file, 1600, 0.82);

  /* 한도를 먼저 봅니다. 올리고 나서 막으면 헛수고입니다. */
  var used = await AL.storageUsed();
  var cap = await AL.storageCap();
  if (cap && used + use.size > cap) {
    throw new Error(AL.t('glFull', {
      used: AL.fmtBytes(used), cap: AL.fmtBytes(cap),
    }));
  }

  /* ⚠ 이름에 시각을 붙입니다. 같은 이름에 덮어쓰면 캐시 때문에
     바뀐 줄 모릅니다(함정 91). */
  var ext = (use.name.match(/\.([a-zA-Z0-9]+)$/) || [, 'jpg'])[1].toLowerCase();
  var path = uid + '/' + personaId + '/cover_' + Date.now() + '.' + ext;

  var up = await AL.sb.storage.from(AL.GALLERY_BUCKET)
    .upload(path, use, { contentType: use.type || 'image/jpeg' });
  if (up.error) throw up.error;

  var ok = await AL.saveGallery(personaId, { cover_path: path });
  if (ok !== true) {
    try { await AL.sb.storage.from(AL.GALLERY_BUCKET).remove([path]); } catch (e) {}
    throw new Error(String(ok));
  }

  /* 기록을 바꾼 **뒤에** 옛것을 지웁니다. */
  if (oldPath && oldPath !== path) {
    try { await AL.sb.storage.from(AL.GALLERY_BUCKET).remove([oldPath]); } catch (e) {}
  }
  return path;
};

AL.removeCover = async function(personaId, path){
  var ok = await AL.saveGallery(personaId, { cover_path: null });
  if (ok !== true) throw new Error(String(ok));
  if (path) {
    try { await AL.sb.storage.from(AL.GALLERY_BUCKET).remove([path]); } catch (e) {}
  }
};

AL.deleteGalleryItem = async function(id, path){
  try { await AL.sb.storage.from(AL.GALLERY_BUCKET).remove([path]); } catch (e) {}
  var res = await AL.sb.from('gallery_items').delete().eq('id', id);
  if (res.error) throw res.error;
};

/* 갤러리 사진의 시한부 주소. 얼굴 사진과 같은 방식입니다. */
AL._galUrls = {};
AL.galleryUrl = async function(path){
  if (!path) return null;
  var now = Date.now();
  var hit = AL._galUrls[path];
  if (hit && hit.until > now) return hit.url;
  try {
    var res = await AL.sb.storage.from(AL.GALLERY_BUCKET).createSignedUrl(path, 3600);
    if (res.error) throw res.error;
    AL._galUrls[path] = { url: res.data.signedUrl, until: now + 50 * 60 * 1000 };
    return res.data.signedUrl;
  } catch (e) {
    console.warn('[gallery] 주소를 못 받았습니다: ' + path + ' — ' +
      ((e && e.message) || String(e)));
    AL._galUrls[path] = { url: null, until: now + 10 * 60 * 1000 };
    return null;
  }
};

/* 배경음은 공개 서랍이라 주소가 고정입니다. 받아올 필요가 없습니다. */
AL.musicUrl = function(path){
  if (!path) return null;
  var res = AL.sb.storage.from(AL.MUSIC_BUCKET).getPublicUrl(path);
  return res && res.data ? res.data.publicUrl : null;
};

/* =====================================================================
   🔴 2026-09-20 — 배경음 갈래 아홉

   ⚠ PC 관리 프로그램(music_manager.py)의 MOODS 와 **같은 열쇠말**을
     씁니다. 한쪽만 고치면 곡이 "그 밖" 으로 떨어집니다.
   ⚠ 곡이 많아지면 목록이 길어져 고르기 어렵습니다. 갈래로 접어
     보여드립니다.
   ===================================================================== */
AL.MUSIC_MOODS = [
  ['celebration',   'mdCelebration'],
  ['mourning',      'mdMourning'],
  ['breakup',       'mdBreakup'],
  ['encouragement', 'mdEncouragement'],
  ['pets',          'mdPets'],
  ['bright',        'mdBright'],
  ['dark',          'mdDark'],
  ['moving',        'mdMoving'],
  ['unknown',       'mdUnknown'],
];

/* 갈래별로 묶어 돌려줍니다. 목록에 없는 갈래는 맨 뒤 "그 밖" 으로.
   ⚠ 빈 갈래는 아예 안 내보냅니다. 빈 제목만 줄줄이 있으면 답답합니다. */
AL.groupMusic = function(songs){
  var out = [];
  var seen = {};
  AL.MUSIC_MOODS.forEach(function(m){
    var part = songs.filter(function(s){ return s.mood === m[0]; });
    part.forEach(function(s){ seen[s.id] = true; });
    if (part.length) out.push({ key: m[0], label: AL.t(m[1]), songs: part });
  });
  var rest = songs.filter(function(s){ return !seen[s.id]; });
  if (rest.length) out.push({ key: '', label: AL.t('mdEtc'), songs: rest });
  return out;
};

AL.loadMusicList = async function(){
  try {
    var res = await AL.sb.from('gallery_music')
      .select('id, title, artist, path, mood, seconds')
      .eq('is_active', true).order('sort').order('title');
    return res.data || [];
  } catch (e) { return []; }
};

/* ── 저장 한도 ──────────────────────────────────────────────────
   ⚠ 이용권에 3GB 가 붙어 있습니다. 다 차면 더 못 올립니다.
     "오래된 것부터 자동 삭제" 는 안 합니다. 손님이 놀랍니다. */
AL.storageUsed = async function(){
  try {
    var res = await AL.sb.rpc('my_storage_used');
    return Number(res.data || 0);
  } catch (e) { return 0; }
};

/* 🔴 2026-09-28 — 한도 = 기본 3GB + 아직 안 끝난 추가 용량 묶음
   서버(my_storage_cap)가 계산합니다. 화면이 더하면 가짜로 늘릴 수 있습니다.
   ⚠ 묶음이 끝나는 순간 한도가 줄어야 하니 오래 붙잡아 두지 않습니다(1분).
   ⚠ 서버 함수가 없거나 실패하면 예전처럼 요금표의 기본 용량을 씁니다. */
AL._cap = null;
AL._capAt = 0;
AL.storageCap = async function(){
  if (AL._cap !== null && Date.now() - AL._capAt < 60000) return AL._cap;
  try {
    var r = await AL.sb.rpc('my_storage_cap');
    if (r.error) throw r.error;
    AL._cap = Number(r.data || 0);
  } catch (e) {
    try {
      var res = await AL.sb.from('alias_pricing_plans')
        .select('storage_gb').eq('tier', 'standard').limit(1).maybeSingle();
      AL._cap = res.data ? Number(res.data.storage_gb) * 1024 * 1024 * 1024 : 0;
    } catch (e2) { AL._cap = 0; }
  }
  AL._capAt = Date.now();
  return AL._cap;
};

/* 🔴 2026-09-28 — 저장 공간 한눈에: 쓴 양 · 한도 · 묶음 · 넘친 날 */
AL.storageStatus = async function(){
  var r = await AL.sb.rpc('my_storage_status');
  if (r.error) throw r.error;
  return r.data || {};
};

/* =====================================================================
   🔴🔴 2026-09-18 신설 — 뒤로 가기

   무슨 일이 났나
     대화 · 관계 상세 · 초대 만들기 어디서든 폰의 뒤로 가기(◁)를
     누르면 **앱이 통째로 나가** 바탕화면으로 갔습니다.

   왜 그런가
     앱 화면(웹뷰)은 뒤로 갈 기록을 제대로 안 쌓습니다. 기록이 없으면
     안드로이드는 "더 갈 데가 없다" 고 보고 앱을 닫습니다.

   ⚠ 손님들은 화면 안 단추보다 폰의 ◁ 를 훨씬 많이 씁니다.
     만드는 쪽은 자기가 만든 단추를 누르니 잘 모르고 지나갑니다.

   어떻게
     화면이 열릴 때 기록을 하나 심어둡니다(pushState). ◁ 를 누르면
     그 기록이 빠지면서 popstate 가 불리고, 그때 원하는 곳으로 보냅니다.

   쓰는 법
     AL.setBack('alias_contacts.html');

     창이나 덮개가 열려 있을 때 그것부터 닫으려면
     AL.setBack('alias_contacts.html', function(){
       if (창이 열려 있음) { 닫기(); return true; }   // true = 내가 처리했다
       return false;                                  // false = 그냥 나가라
     });

   ⚠ 통화화면에는 달지 마세요. 거기서 뒤로 가면 끊은 전화가
     되살아납니다. 일부러 기록을 안 남기게 해둔 자리입니다(2026-09-10).
   ===================================================================== */
AL.setBack = function(url, handler){
  try { history.pushState({ al: 1 }, ''); } catch (e) {}

  window.addEventListener('popstate', function(){
    /* 화면이 먼저 처리할 일이 있으면 맡깁니다. */
    if (typeof handler === 'function') {
      var handled = false;
      try { handled = handler(); } catch (e) { console.warn('[back] 처리 중 문제', e); }
      if (handled) {
        /* 한 걸음만 물러났으니 기록을 다시 심어둡니다. */
        try { history.pushState({ al: 1 }, ''); } catch (e) {}
        return;
      }
    }
    /* ⚠ replace 를 씁니다. href 로 가면 기록이 쌓여 뒤로 가기가
       제자리를 맴돕니다. */
    location.replace(url);
  });
};

/* 이 관계에서 상대가 쓰는 별칭. 갤러리로 가려면 필요합니다.
   ⚠ link_sides 정책이 남의 줄을 막고 있어 화면에서는 못 읽습니다.
     서버 함수가 "내가 그 링크에 있는가" 를 보고 알려줍니다. */
AL.peerPersona = async function(linkId){
  try {
    var res = await AL.sb.rpc('peer_persona', { p_link_id: linkId });
    var row = (res.data || [])[0];
    return row || null;
  } catch (e) {
    console.warn('[gallery] 상대 별칭을 못 찾았습니다', e);
    return null;
  }
};

/* 유튜브 주소에서 영상 번호만 떼어냅니다.
   ⚠ 주소 전체를 저장하면 안 됩니다. 여러 모양이 있고, 추적용 꼬리표가
     붙어 오기도 합니다. 번호만 남깁니다. */
AL.youtubeId = function(url){
  if (!url) return null;
  var s = String(url).trim();
  if (/^[\w-]{11}$/.test(s)) return s;          // 번호를 바로 넣은 경우
  var m = s.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
};

/* 내 별칭 이름 → 사진 경로 표를 만듭니다.

   ⚠ my_contacts() 는 **내 별칭의 사진을 안 실어 보냅니다.**
     (상대 사진만 보냅니다.) 함수를 고치면 반환 모양이 바뀌어 다른 화면까지
     영향을 받으므로, 별칭 목록을 따로 읽어 이름으로 짝을 맞춥니다.
     별칭 이름은 계정 안에서 겹치지 않게 막혀 있어 이 방법이 통합니다.
   ⚠ 별칭은 보통 두세 개라 값이 싸고, 한 번 읽어 기억해 둡니다. */
AL._faceMap = null;

AL.myFaceMap = async function(force){
  if (AL._faceMap && !force) return AL._faceMap;
  try {
    var res = await AL.sb.from('personas').select('display_name, avatar_url');
    var map = {};
    (res.data || []).forEach(function(a){
      if (a.avatar_url) map[a.display_name] = a.avatar_url;
    });
    AL._faceMap = map;
    return map;
  } catch (e) {
    console.warn('[face] 별칭 사진을 못 읽었습니다', e);
    return AL._faceMap || {};
  }
};

/* 이 별칭으로 이어진 사람이 몇 명인가.
   올리기 전에 "몇 명이 보게 되는지" 를 알려주려고 셉니다.
   숫자로 보이면 무게가 달라집니다. */
AL.faceAudience = async function(personaId){
  try {
    var res = await AL.sb.from('link_sides')
      .select('link_id').eq('persona_id', personaId);
    return (res.data || []).length;
  } catch (e) { return 0; }
};

/* 이미 만들어진 요소에 칠할 때 씁니다. */
AL.paintFace = function(el, name){
  if (!el) return;
  var f = AL.faceStyle(name);
  el.style.background = f.bg;
  el.style.color = f.fg;
  el.style.border = '1px solid ' + f.line;
  el.style.borderRadius = f.radius;
};

AL.copyText = async function(text, btn){
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      var was = btn.textContent;
      btn.textContent = AL.t('copied');
      setTimeout(function(){ btn.textContent = was; }, 1600);
    }
    return true;
  } catch (e) { return false; }
};

/* ── 메뉴판 ─────────────────────────────────────────────────────────
   관계마다 쓰는 기능이 다릅니다. 업무용 방에 기념일이 뜨면 어색합니다.

   ⚠ 끄는 것은 화면에서 감추는 것뿐입니다. 지난 기록은 지워지지 않습니다.
     기념일을 껐다가 다시 켜면 그대로 있습니다.

   ⚠ features 가 비어 있으면 preset 이 정한 기본을 씁니다.
     그래야 "아무것도 안 정한 방" 도 자연스럽게 동작합니다.
------------------------------------------------------------------ */
AL.FEATURES = [
  ['goals',   'fnGoals',    'fnGoalsD'],
  ['question','fnQuestion', 'fnQuestionD'],
  ['music',   'fnMusic',    'fnMusicD'],
  ['away',    'fnAway',     'fnAwayD'],
  ['expiry',  'fnExpiry',   'fnExpiryD'],
  ['preview', 'fnPreview',  'fnPreviewD'],
  ['voice',   'fnVoice',    'fnVoiceD'],
  ['emoji',   'fnEmoji',    'fnEmojiD'],
  ['search',  'fnSearch',   'fnSearchD'],
];

AL.PRESETS = {
  personal: { goals:1, question:1, music:1, away:1, expiry:1, preview:1, voice:1, emoji:1, search:1 },
  work:     { goals:0, question:0, music:0, away:1, expiry:1, preview:1, voice:1, emoji:1, search:1 },
  pro:      { goals:0, question:0, music:0, away:1, expiry:0, preview:1, voice:0, emoji:0, search:1 },
};

/* 이 방에서 그 기능을 쓰나. features 가 비었으면 preset 을 따릅니다. */
AL.featureOn = function(link, key){
  var f = link && link.features;
  if (f && Object.prototype.hasOwnProperty.call(f, key)) return !!f[key];
  var p = AL.PRESETS[(link && link.preset) || 'personal'] || AL.PRESETS.personal;
  return !!p[key];
};

AL.openMenu = function(sideId, link){
  return new Promise(function(resolve){
    var preset = (link && link.preset) || 'personal';
    var feats = Object.assign({}, (link && link.features) || {});

    var bg = document.createElement('div'); bg.className = 'pk-bg';
    var sheet = document.createElement('div'); sheet.className = 'pk';
    document.body.appendChild(bg); document.body.appendChild(sheet);

    var done = false;
    function close(v){
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      bg.remove(); sheet.remove();
      resolve(v);
    }
    function onKey(e){ if (e.key === 'Escape') close(null); }
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', function(){ close(null); });

    function isOn(key){
      if (Object.prototype.hasOwnProperty.call(feats, key)) return !!feats[key];
      var p = AL.PRESETS[preset] || AL.PRESETS.personal;
      return !!p[key];
    }

    function draw(){
      sheet.innerHTML = '<div class="grip"></div>';
      var h = document.createElement('p'); h.className = 'pk-title';
      h.textContent = AL.t('mnTitle'); sheet.appendChild(h);
      var n = document.createElement('p'); n.className = 'pk-note';
      n.textContent = AL.t('mnNote'); sheet.appendChild(n);

      var pl = document.createElement('p'); pl.className = 'pk-note';
      pl.style.margin = '0 0 7px'; pl.textContent = AL.t('mnPreset');
      sheet.appendChild(pl);

      var row = document.createElement('div');
      row.className = 'swatches'; row.style.marginBottom = '18px';
      [['personal','mnPersonal'], ['work','mnWork'], ['pro','mnPro']].forEach(function(o){
        var b = document.createElement('button');
        b.className = 'sw' + (preset === o[0] && !Object.keys(feats).length ? ' on' : '');
        b.textContent = AL.t(o[1]);
        b.addEventListener('click', function(){
          preset = o[0];
          feats = {};                 // 한 번에 고르면 하나씩 정한 것은 지웁니다
          draw();
        });
        row.appendChild(b);
      });
      sheet.appendChild(row);

      var el = document.createElement('p'); el.className = 'pk-note';
      el.style.margin = '0 0 7px'; el.textContent = AL.t('mnEach');
      sheet.appendChild(el);

      AL.FEATURES.forEach(function(f){
        var on = isOn(f[0]);
        var item = document.createElement('div');
        item.className = 'fn-row' + (on ? ' on' : '');

        var mid = document.createElement('div'); mid.className = 'fn-mid';
        var b = document.createElement('b'); b.textContent = AL.t(f[1]); mid.appendChild(b);
        var d = document.createElement('span'); d.textContent = AL.t(f[2]); mid.appendChild(d);
        item.appendChild(mid);

        var tg = document.createElement('button');
        tg.className = 'fn-tg' + (on ? ' on' : '');
        tg.textContent = AL.t(on ? 'mnOn' : 'mnOff');
        tg.addEventListener('click', function(){
          feats[f[0]] = !on;
          draw();
        });
        item.appendChild(tg);
        sheet.appendChild(item);
      });

      var go = document.createElement('button');
      go.className = 'pk-go'; go.style.width = '100%'; go.style.marginTop = '16px';
      go.textContent = AL.t('save');
      go.addEventListener('click', async function(){
        go.disabled = true;
        try {
          // preset 은 방에, 하나씩 고른 것은 내 쪽에 담습니다.
          // 그래야 상대가 자기 취향대로 또 끌 수 있습니다.
          var a = await AL.sb.from('links').update({ preset: preset })
            .eq('id', (link && link.id)).select('id');
          if (a.error) throw a.error;
          var b2 = await AL.sb.from('link_sides')
            .update({ features: Object.keys(feats).length ? feats : null })
            .eq('id', sideId).select('id');
          if (b2.error) throw b2.error;
          close({ preset: preset, features: Object.keys(feats).length ? feats : null });
        } catch (e) {
          console.error(e);
          var err = document.createElement('div'); err.className = 'pk-err';
          err.textContent = e.message || String(e);
          sheet.appendChild(err);
          go.disabled = false;
        }
      });
      sheet.appendChild(go);
    }
    draw();
  });
};

/* ── 간단한 고르개 ──────────────────────────────────────────────────
   두세 가지 중에 하나 고를 때 씁니다.
     var v = await AL.pickOne([{key,label,note}, ...]);
     null 이면 닫은 것입니다.
------------------------------------------------------------------ */
AL.pickOne = function(items, title){
  return new Promise(function(resolve){
    var bg = document.createElement('div'); bg.className = 'pk-bg';
    var sheet = document.createElement('div'); sheet.className = 'pk';
    document.body.appendChild(bg); document.body.appendChild(sheet);

    var done = false;
    function close(v){
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      bg.remove(); sheet.remove();
      resolve(v);
    }
    function onKey(e){ if (e.key === 'Escape') close(null); }
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', function(){ close(null); });

    sheet.innerHTML = '<div class="grip"></div>';
    if (title) {
      var h = document.createElement('p'); h.className = 'pk-title';
      h.textContent = title; sheet.appendChild(h);
    }
    items.forEach(function(it){
      var card = document.createElement('div');
      card.className = 'roomchoice';
      var b = document.createElement('b'); b.textContent = it.label; card.appendChild(b);
      if (it.note) {
        var d = document.createElement('span'); d.textContent = it.note; card.appendChild(d);
      }
      card.addEventListener('click', function(){ close(it.key); });
      sheet.appendChild(card);
    });
  });
};

/* ── 사라지는 시간 고르개 ───────────────────────────────────────────
   메시지 하나에도, 대화방 전체에도 씁니다.
     var h = await AL.pickExpiry(현재값, '방인가');
     null      닫음
     0         안 사라짐
     숫자      그만큼 지나면 사라짐 (시간 단위, 메시지는 분 단위)
------------------------------------------------------------------ */
AL.EXPIRY_MSG  = [[0,'exOff'], [5/60,'ex5m'], [1,'ex1h'], [24,'ex1d'], [24*7,'ex7d']];
AL.EXPIRY_ROOM = [[0,'exOff'], [24,'ex1d'], [24*7,'ex7d'], [24*30,'ex30d']];

AL.expiryLabel = function(hours){
  var all = AL.EXPIRY_MSG.concat(AL.EXPIRY_ROOM);
  for (var i = 0; i < all.length; i++) {
    if (Math.abs(all[i][0] - hours) < 0.001) return AL.t(all[i][1]);
  }
  return String(hours) + 'h';
};

AL.pickExpiry = function(current, forRoom){
  return new Promise(function(resolve){
    var bg = document.createElement('div'); bg.className = 'pk-bg';
    var sheet = document.createElement('div'); sheet.className = 'pk';
    document.body.appendChild(bg); document.body.appendChild(sheet);

    var done = false;
    function close(v){
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      bg.remove(); sheet.remove();
      resolve(v);
    }
    function onKey(e){ if (e.key === 'Escape') close(null); }
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', function(){ close(null); });

    sheet.innerHTML = '<div class="grip"></div>';
    var h = document.createElement('p'); h.className = 'pk-title';
    h.textContent = AL.t(forRoom ? 'exRoom' : 'exMsgOnce');
    sheet.appendChild(h);

    if (forRoom) {
      var n = document.createElement('p'); n.className = 'pk-note';
      n.textContent = AL.t('exRoomNote');
      sheet.appendChild(n);
    }

    (forRoom ? AL.EXPIRY_ROOM : AL.EXPIRY_MSG).forEach(function(o){
      var b = document.createElement('button');
      b.className = 'pk-opt' + (Math.abs((current || 0) - o[0]) < 0.001 ? ' cur' : '');
      b.textContent = AL.t(o[1]);
      b.addEventListener('click', function(){ close(o[0]); });
      sheet.appendChild(b);
    });
  });
};

/* 알림줄 문구 — DB에는 열쇠만 담고 화면이 말로 바꿉니다.
   그래야 언어를 바꿔도 지난 알림줄까지 같이 바뀝니다. */
AL.systemText = function(raw){
  var v;
  try { v = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return raw; }
  if (!v || !v.k) return String(raw || '');
  var who = v.mine ? AL.t('sysYou') : (v.who || '');
  if (v.k === 'sysAutoDelOn')
    return AL.t('sysAutoDelOn', { who: who, label: AL.expiryLabel(v.hours) });
  if (v.k === 'sysAutoDelOff')
    return AL.t('sysAutoDelOff', { who: who });
  return AL.t(v.k, v);
};

/* 글 속의 첫 주소 하나 */
AL.firstUrl = function(text){
  if (!text) return null;
  var m = String(text).match(/https?:\/\/[^\s<>"']+/);
  return m ? m[0] : null;
};

/* ── 공용 별칭 고르개 ────────────────────────────────────────────────
   어디서나 같은 모양으로 뜹니다. 목록에 없으면 그 자리에서 만들 수 있어
   화면을 떠날 일이 없습니다.

   쓰는 법:
     var picked = await AL.pickAlias({ currentId, currentName, note });
     if (!picked) return;            // 닫음
     picked.id / picked.display_name

   ⚠ 관계 상세 · 초대 보내기 · 초대 받기 · (나중에) 통화 화면이 다 이걸 씁니다.
     여기를 고치면 그 전부가 같이 바뀝니다.
------------------------------------------------------------------- */
AL.pickAlias = function(opts){
  opts = opts || {};
  return new Promise(function(resolve){
    var bg = document.createElement('div');
    bg.className = 'pk-bg';
    var sheet = document.createElement('div');
    sheet.className = 'pk';
    document.body.appendChild(bg);
    document.body.appendChild(sheet);

    var aliases = [];
    var done = false;

    function close(val){
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      bg.remove(); sheet.remove();
      resolve(val || null);
    }
    function onKey(e){ if (e.key === 'Escape') close(null); }
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', function(){ close(null); });

    function paintList(){
      sheet.innerHTML = '';
      var grip = document.createElement('div'); grip.className = 'grip';
      sheet.appendChild(grip);

      var h = document.createElement('p'); h.className = 'pk-title';
      h.textContent = AL.t('pkTitle'); sheet.appendChild(h);

      if (opts.note) {
        var n = document.createElement('p'); n.className = 'pk-note';
        n.textContent = opts.note; sheet.appendChild(n);
      }

      aliases.forEach(function(a){
        var cur = (opts.currentId && a.id === opts.currentId) ||
                  (!opts.currentId && opts.currentName && a.display_name === opts.currentName);
        var b = document.createElement('button');
        b.className = 'pk-opt' + (cur ? ' cur' : '');
        var nameSpan = document.createElement('span');
        nameSpan.textContent = a.display_name;
        b.appendChild(nameSpan);
        if (cur) {
          var tick = document.createElement('span');
          tick.className = 'pk-tick';
          tick.textContent = AL.t('pkCurrent');
          b.appendChild(tick);
        }
        b.addEventListener('click', function(){ close(a); });
        sheet.appendChild(b);
      });

      var sep = document.createElement('div'); sep.className = 'pk-sep';
      sheet.appendChild(sep);

      var mk = document.createElement('button');
      mk.className = 'pk-new';
      mk.textContent = AL.t('pkNew');
      mk.addEventListener('click', paintForm);
      sheet.appendChild(mk);
    }

    function paintForm(){
      sheet.innerHTML = '';
      var grip = document.createElement('div'); grip.className = 'grip';
      sheet.appendChild(grip);

      var box = document.createElement('div'); box.className = 'pk-form';
      var lab = document.createElement('p'); lab.className = 'pk-title';
      lab.textContent = AL.t('pkNewLabel'); box.appendChild(lab);

      var inp = document.createElement('input');
      inp.type = 'text'; inp.maxLength = 20; inp.autocomplete = 'off';
      box.appendChild(inp);

      var hint = document.createElement('p'); hint.className = 'hint';
      hint.textContent = AL.t('aliasNameHint'); box.appendChild(hint);

      var go = document.createElement('button');
      go.className = 'pk-go'; go.textContent = AL.t('pkNewGo');
      box.appendChild(go);

      var err = null;
      function fail(msg){
        if (!err) { err = document.createElement('div'); err.className = 'pk-err'; box.appendChild(err); }
        err.textContent = msg;
      }
      async function submit(){
        go.disabled = true;
        try {
          var made = await AL.createAlias(inp.value, aliases);
          close(made);
        } catch (e) {
          console.error(e);
          fail(e.message || String(e));
          go.disabled = false;
        }
      }
      go.addEventListener('click', submit);
      inp.addEventListener('keydown', function(e){ if (e.key === 'Enter') submit(); });

      sheet.appendChild(box);
      inp.focus();
    }

    AL.loadAliases().then(function(list){
      aliases = list;
      if (!aliases.length) paintForm();   // 하나도 없으면 바로 만들기부터
      else paintList();
    }).catch(function(e){
      console.error(e);
      close(null);
    });
  });
};

/* ── 🔴 실시간 채널에 새 토큰 물려주기 ─────────────────────────────
   함정 ⑥ — 토큰은 한 시간쯤이면 만료됩니다.
   보내기(callFn)는 매번 getSession() 으로 새 토큰을 읽어서 괜찮은데,
   실시간 채널은 처음 붙을 때의 토큰을 그대로 쥐고 있습니다.
   만료되면 조용히 끊기고 다시 안 붙습니다.

   실제로 여섯 시간짜리 대화에서 양쪽 다 상대 메시지를 못 받았습니다.
   자기가 보낸 것만 보여서 겉으로는 멀쩡해 보입니다.
------------------------------------------------------------------ */
AL._lastToken = null;

AL.sb.auth.onAuthStateChange(function(_event, session){
  if (session && session.access_token) {
    AL._lastToken = session.access_token;
    try { AL.sb.realtime.setAuth(session.access_token); } catch (e) {}
  }
});

/* 지금 토큰을 실시간에 한 번 물려줍니다(첫 진입용) */
AL.syncRealtimeAuth = async function(){
  try {
    var sess = await AL.sb.auth.getSession();
    if (sess.data.session) {
      // ⚠ 창을 닫을 때는 getSession 을 기다릴 수 없습니다. 미리 담아둡니다.
      AL._lastToken = sess.data.session.access_token;
      AL.sb.realtime.setAuth(sess.data.session.access_token);
    }
  } catch (e) {}
};

/* ── 알림 설정 ──────────────────────────────────────────────────────
   소리·진동을 켜고 끕니다. 이 기기에만 저장됩니다.
------------------------------------------------------------------ */
AL.PREF_KEY = 'alias_prefs_v1';

AL.prefs = function(){
  try {
    var raw = localStorage.getItem(AL.PREF_KEY);
    var p = raw ? JSON.parse(raw) : {};
    return { sound: p.sound !== false, vibrate: p.vibrate !== false };
  } catch (e) { return { sound: true, vibrate: true }; }
};

AL.setPref = function(key, on){
  var p = AL.prefs();
  p[key] = !!on;
  try { localStorage.setItem(AL.PREF_KEY, JSON.stringify(p)); } catch (e) {}
  return p;
};

/* 딩동. 소리 파일 없이 브라우저가 직접 냅니다.
   ⚠ 브라우저 규칙상 손님이 화면을 한 번 누르기 전에는 소리가 안 납니다.
     막을 방법이 없어 설정 화면에 그렇게 적어뒀습니다. */
AL.ding = function(){
  if (!AL.prefs().sound) return;
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    var ctx = new Ctx();
    var t0 = ctx.currentTime;
    [880, 1244].forEach(function(freq, i){
      var at = t0 + i * 0.13;
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.16, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(at); osc.stop(at + 0.35);
    });
    setTimeout(function(){ try { ctx.close(); } catch (e) {} }, 900);
  } catch (e) { /* 소리가 안 나도 대화에는 지장 없습니다 */ }
};

/* 진동. ⚠ iOS 사파리는 지원하지 않습니다. */
AL.buzz = function(){
  if (!AL.prefs().vibrate) return;
  try { if (navigator.vibrate) navigator.vibrate([55, 45, 55]); } catch (e) {}
};

AL.alertNew = function(){ AL.ding(); AL.buzz(); };

/* ── 전화벨 ──────────────────────────────────────────────────────────
   받을 때까지 계속 울립니다. 한 번만 울리면 놓칩니다.
   ⚠ 소리 설정을 꺼둔 사람에게는 진동만 갑니다.
------------------------------------------------------------------ */
AL._ringTimer = null;

/* ── 통화연결음 ──────────────────────────────────────────────────────
   거는 쪽에도 소리가 나야 합니다. 아무 소리 없이 기다리면 답답하고,
   걸리고 있는 건지 멈춘 건지 알 수가 없습니다.

   ⚠ 받는 쪽 벨(딩동)과 달라야 합니다. 실제 전화기의 통화연결음은
     낮고 길게 울립니다. 한국 기준으로 1초 울리고 2초 쉽니다.
   ⚠ 소리 설정을 꺼두셨으면 안 납니다.
------------------------------------------------------------------ */
AL._dialTimer = null;
AL._dialCtx = null;

AL.startDialTone = function(){
  AL.stopDialTone();
  if (!AL.prefs().sound) return;
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    AL._dialCtx = new Ctx();

    var beep = function(){
      if (!AL._dialCtx) return;
      var ctx = AL._dialCtx;
      var t0 = ctx.currentTime;
      // 낮은 두 음을 겹칩니다. 전화기 소리에 가깝습니다.
      [440, 480].forEach(function(freq){
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.04);
        gain.gain.setValueAtTime(0.07, t0 + 0.95);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t0); osc.stop(t0 + 1.05);
      });
    };

    beep();
    AL._dialTimer = setInterval(beep, 3000);   // 1초 울리고 2초 쉼
  } catch (e) { /* 소리가 안 나도 통화에는 지장 없습니다 */ }
};

AL.stopDialTone = function(){
  if (AL._dialTimer) { clearInterval(AL._dialTimer); AL._dialTimer = null; }
  if (AL._dialCtx) { try { AL._dialCtx.close(); } catch (e) {} AL._dialCtx = null; }
};

/* 🔴🔴 2026-09-10 고침 두 가지

   ① 45초 시계에 손잡이를 안 달았습니다.
      전에는 setTimeout 을 그냥 던져두어서, 45초 안에 다음 전화가 오면
      "앞 전화의 45초" 가 뒤늦게 터져 **새 전화의 벨을 꺼버렸습니다.**
      이제 손잡이를 붙들고 stopRinging 에서 같이 끕니다.

   ② 앱에서는 소리를 두 번 냅니다 (함정 3-2 의 정체).
      앱에서는 안드로이드가 알림 채널의 **진짜 벨소리**를 먼저 울립니다.
      그런데 통화화면이 열리면 여기서 **알림음(딩동)** 을 또 2.4초마다
      냅니다. 손님 귀에는 "크게 서너 번 울리다 모기소리로 작아진다" 로
      들립니다. 폰이 앱을 재우는 게 아니었습니다.
      → 앱에서는 quiet 로 불러서 진동만 하게 합니다.
        브라우저에서는 알림 채널이 없으니 그대로 소리를 냅니다. */
AL._ringStop = null;
AL._ringCtx = null;

/* 🔴🔴 2026-09-12 신설 — 진짜 전화벨

   왜 필요한가
     전에는 걸려온 전화에 AL.alertNew()(딩동)를 썼습니다. 그건 메시지
     알림음이라 짧고 작습니다. 손님이 "모기소리" 라고 하셨습니다.

     2026-09-12 에 USE_FULL_SCREEN_INTENT 권한을 넣자, 전화가 오면
     통화화면이 **즉시** 열리게 됐습니다. 그때 안드로이드 알림이
     지워지면서 알림 채널의 벨도 같이 멎습니다(함정 65).
     그러면 소리를 낼 사람이 화면밖에 없습니다.

   그래서 여기서 제대로 된 벨을 만듭니다.
     440Hz + 480Hz 를 겹쳐 "따르릉" 두 번, 그리고 쉼.
     예전 전화기 벨소리가 이 두 음입니다.

   ⚠ 소리 상자(AudioContext)를 하나만 만들어 계속 씁니다.
     울릴 때마다 새로 만들면 폰이 버거워합니다.
   ⚠ 소리가 막히면(자동재생 정책) 진동이라도 납니다. */
AL.ringTone = function(){
  if (!AL.prefs().sound) return;
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!AL._ringCtx) AL._ringCtx = new Ctx();
    var ctx = AL._ringCtx;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }

    var t0 = ctx.currentTime;
    [0, 0.55].forEach(function(off){          // 따르릉 두 번
      var at = t0 + off;
      [440, 480].forEach(function(f){
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.30, at + 0.03);
        g.gain.setValueAtTime(0.30, at + 0.38);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.46);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(at); osc.stop(at + 0.5);
      });
    });
  } catch (e) { /* 소리가 안 나도 진동은 납니다 */ }
};

/* 🔴 2026-09-11 고침 두 가지

   ① 45초 시계에 손잡이를 안 달았습니다.
      전에는 setTimeout 을 그냥 던져두어서, 45초 안에 다음 전화가 오면
      "앞 전화의 45초" 가 뒤늦게 터져 새 전화의 벨을 꺼버렸습니다.

   ② 2026-09-12 — quiet 는 이제 거의 안 씁니다.
      통화화면이 열릴 때 안드로이드 알림을 바로 지우므로 소리가 겹치지
      않습니다. 그래서 화면이 마음껏 울려도 됩니다(함정 59 해소). */
/* 🔴 2026-11-21 와파 「전화 올 때」 — ring(벨+진동) · vibrate(진동만) · silent(무음). 통화 설정에서 고름 */
AL.ringMode = function(){ try { var v = localStorage.getItem('wafa_ring'); return (v === 'vibrate' || v === 'silent') ? v : 'ring'; } catch (e) { return 'ring'; } };
AL.setRingMode = function(v){
  v = (v === 'vibrate' || v === 'silent') ? v : 'ring';
  try { localStorage.setItem('wafa_ring', v); } catch (e) {}
  try { if (window.AliasNative && AliasNative.setRingMode) AliasNative.setRingMode(v); } catch (e) {}
};
/* 🔴 2026-11-21 와파 아이폰 1.1 — 화면 바탕색을 앱에 알려 위 · 아래 흰 띠를 같은 색으로(주간 · 야간 바꿀 때도) */
(function(){
  var last = '';
  function push(){
    try {
      if (!(window.AliasNative && AliasNative.setBg) || !document.body) return;
      var c = getComputedStyle(document.body).backgroundColor || '', m = c.match(/\d+(\.\d+)?/g);
      if (!m || m.length < 3 || (m.length > 3 && +m[3] === 0)) return;
      var r = +m[0], g = +m[1], b = +m[2], hex = '#' + [r, g, b].map(function(x){ return ('0' + Math.round(x).toString(16)).slice(-2); }).join('');
      if (hex === last) return; last = hex;
      AliasNative.setBg(hex, (0.299 * r + 0.587 * g + 0.114 * b) < 128);
    } catch (e) {}
  }
  function start(){
    push(); setTimeout(push, 600);
    try { new MutationObserver(function(){ setTimeout(push, 50); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] }); } catch (e) {}
    try { new MutationObserver(function(){ setTimeout(push, 50); }).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* 앱을 열 때마다 앱(안드로이드 · 아이폰)에도 알려 둠 — 앱이 꺼져 있을 때 오는 전화도 이 설정으로 */
setTimeout(function(){ try { if (window.AliasNative && AliasNative.setRingMode) AliasNative.setRingMode(AL.ringMode()); } catch (e) {} }, 1500);

AL.startRinging = function(opts){
  AL.stopRinging();
  var quiet = !!(opts && opts.quiet), rm = AL.ringMode();
  if (rm === 'silent') return;                 // 무음 — 화면만

  var beat = function(){
    if (!quiet && rm === 'ring') AL.ringTone();
    try { if (navigator.vibrate) navigator.vibrate([500, 220, 500]); } catch (e) {}
  };

  beat();
  AL._ringTimer = setInterval(beat, 2400);
  // 안 받으면 45초 뒤 저절로 멎습니다. 영영 울리면 곤란합니다.
  AL._ringStop = setTimeout(AL.stopRinging, 45000);
};

AL.stopRinging = function(){
  if (AL._ringTimer) { clearInterval(AL._ringTimer); AL._ringTimer = null; }
  if (AL._ringStop) { clearTimeout(AL._ringStop); AL._ringStop = null; }
  if (AL._ringCtx) { try { AL._ringCtx.close(); } catch (e) {} AL._ringCtx = null; }
  try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {}
};

/* ── 새 메시지 엿듣기 ───────────────────────────────────────────────
   messages 표의 변화를 직접 듣습니다(블록 20). 채널 하나로 모든 링크를
   덮습니다. RLS가 걸러주므로 내 링크의 것만 옵니다.

   ⚠ 대화창의 broadcast 와는 별개입니다. 그쪽은 그 방 안에서만 씁니다.
   ⚠ 3단계에서 진짜 푸시가 붙으면 이 자리는 "앱이 켜져 있을 때"용으로 남습니다.
------------------------------------------------------------------ */
AL.watchMessages = function(onInsert){
  var ch = null;
  var tries = 0;

  function connect(){
    if (ch) { try { AL.sb.removeChannel(ch); } catch (e) {} }
    ch = AL.sb.channel('my-messages-' + Date.now())
      .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          function(e){ if (e && e.new) onInsert(e.new); })
      .subscribe(function(status){
        if (status === 'SUBSCRIBED') { tries = 0; return; }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          // 끊기면 다시 붙습니다. 점점 뜸하게 시도해서 서버를 두드리지 않습니다.
          tries++;
          setTimeout(connect, Math.min(30000, 2000 * tries));
        }
      });
  }

  AL.syncRealtimeAuth().then(connect);

  // 다른 탭에 갔다 오면 그 사이 끊겼을 수 있어 한 번 더 붙입니다.
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState === 'visible') AL.syncRealtimeAuth().then(connect);
  });

  return { stop: function(){ if (ch) { try { AL.sb.removeChannel(ch); } catch (e) {} } } };
};

/* ── 모양(테마) ─────────────────────────────────────────────────────
   <html> 에 표를 붙이면 alias_theme.css 가 알아서 색을 갈아끼웁니다.

   ⚠ 계정에 저장합니다. 폰과 PC에서 같은 모양이 나와야 하니까요.
     (소리·진동은 기기마다 다른 게 맞아서 localStorage 에 둡니다)
   ⚠ 서버 응답을 기다리면 화면이 잠깐 기본색으로 번쩍입니다.
     그래서 기기에도 한 벌 남겨두고, 그것으로 먼저 칠합니다.
------------------------------------------------------------------ */
AL.THEME_KEY = 'alias_theme_v1';
/* 🔴 2026-09-19 — fs(글씨 크기) · fw(글씨 굵기) 를 더했습니다.
   ⚠ 여기 없으면 화면이 고르개를 그릴 때 아무것도 안 켜진 채로 나옵니다. */
AL.THEME_DEFAULT = { mode:'auto', color:'midnight',   /* 🔴 2026-12-07 와파: 처음엔 휴대폰 설정(주간 · 야간)을 따름 */
                     bubble:'round', scene:'none',
                     fs:'md', fw:'normal', ff:'system' };

AL.readThemeCache = function(){
  try {
    var raw = localStorage.getItem(AL.THEME_KEY);
    return raw ? Object.assign({}, AL.THEME_DEFAULT, JSON.parse(raw)) : Object.assign({}, AL.THEME_DEFAULT);
  } catch (e) { return Object.assign({}, AL.THEME_DEFAULT); }
};

/* 표를 붙입니다. mode 가 auto 면 기기 설정을 따릅니다. */
AL.applyTheme = function(t){
  t = Object.assign({}, AL.THEME_DEFAULT, t || {});
  var mode = t.mode;
  if (mode === 'auto') {
    mode = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches)
      ? 'light' : 'dark';
  }
  /* 🔴 2026-10-21 흰색은 늘 흰 바탕(주간)으로 */
  if (t.color === 'white' || t.color === 'sky') mode = 'light';
  var el = document.documentElement;
  el.setAttribute('data-mode', mode);
  el.setAttribute('data-color', t.color);
  el.setAttribute('data-bubble', t.bubble);
  /* 🔴 2026-09-19 — 글씨 크기와 굵기.
     ⚠ "주간 바탕이 연해서 안 읽힌다" 는 말씀에서 시작했는데, 색보다
       크기와 굵기가 더 크게 듣습니다. 색과 함께 고르게 둡니다. */
  el.setAttribute('data-fs', t.fs || 'md');
  el.setAttribute('data-fw', t.fw || 'normal');
  /* 🔴 2026-09-19 — 글씨체.
     ⚠ system 이면 표를 아예 안 붙입니다. 손님이 폰 설정에서 고른
       글씨체를 그대로 따르게 두는 것이 가장 편합니다. */
  if (t.ff && t.ff !== 'system') el.setAttribute('data-font', t.ff);
  else el.removeAttribute('data-font');
  AL.paintScene(t.scene);
  return t;
};

/* 계절 그림 — 떨어지는 것만으로는 밋밋합니다.
   ⚠ 그림 파일을 안 씁니다. 도형으로 그려서 테마 색을 따르게 합니다.
     파일을 받아오면 느리고, 색이 테마와 안 맞습니다. */
AL.SCENE_PROPS = {
  snow: [
    /* 눈사람 */
    { w: 70, h: 96, x: 8, svg:
      '<circle cx="35" cy="70" r="24" fill="currentColor"/>' +
      '<circle cx="35" cy="38" r="17" fill="currentColor"/>' +
      '<circle cx="35" cy="16" r="12" fill="currentColor"/>' +
      '<rect x="20" y="4" width="30" height="4" fill="currentColor"/>' +
      '<rect x="26" y="-6" width="18" height="12" fill="currentColor"/>' +
      '<path d="M18 36 L2 24 M52 36 L68 24" stroke="currentColor" stroke-width="3" fill="none"/>' },
    /* 썰매 */
    { w: 84, h: 44, x: 74, svg:
      '<path d="M6 34 h64 a8 8 0 0 1 8 8 h-8 M6 34 v-6 h58 v6" fill="none" stroke="currentColor" stroke-width="3"/>' +
      '<path d="M2 40 h74" stroke="currentColor" stroke-width="3"/>' +
      '<path d="M16 34 v6 M40 34 v6 M62 34 v6" stroke="currentColor" stroke-width="2"/>' },
    /* 침엽수 */
    { w: 56, h: 92, x: 88, svg:
      '<path d="M28 2 L46 34 H10 Z M28 24 L52 60 H4 Z M28 46 L58 84 H-2 Z" fill="currentColor"/>' +
      '<rect x="24" y="82" width="8" height="10" fill="currentColor"/>' },
  ],
  rain: [
    /* 우산 */
    { w: 78, h: 92, x: 10, svg:
      '<path d="M4 40 a35 35 0 0 1 70 0 Z" fill="currentColor"/>' +
      '<path d="M39 40 v40 a10 10 0 0 0 20 0" fill="none" stroke="currentColor" stroke-width="4"/>' },
    /* 웅덩이 */
    { w: 120, h: 18, x: 62, svg:
      '<ellipse cx="60" cy="12" rx="58" ry="7" fill="currentColor"/>' },
    /* 장화 */
    { w: 44, h: 52, x: 88, svg:
      '<path d="M10 2 h18 v30 h12 a6 6 0 0 1 6 6 v10 H10 Z" fill="currentColor"/>' },
  ],
  petals: [
    /* 벚나무 가지 */
    { w: 150, h: 78, x: 0, svg:
      '<path d="M0 6 q40 12 66 34 M22 12 q12 20 8 34 M52 26 q22 4 34 22 M86 44 q20 2 34 16" ' +
        'fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="30" cy="46" r="6" fill="currentColor"/>' +
      '<circle cx="62" cy="36" r="5" fill="currentColor"/>' +
      '<circle cx="94" cy="56" r="6" fill="currentColor"/>' +
      '<circle cx="120" cy="62" r="4" fill="currentColor"/>' },
    /* 꽃잎 무더기 */
    { w: 100, h: 16, x: 70, svg:
      '<ellipse cx="20" cy="10" rx="18" ry="5" fill="currentColor"/>' +
      '<ellipse cx="56" cy="12" rx="22" ry="4" fill="currentColor"/>' +
      '<ellipse cx="86" cy="9" rx="13" ry="5" fill="currentColor"/>' },
  ],
  stars: [
    /* 능선 */
    { w: 260, h: 84, x: 0, svg:
      '<path d="M0 84 L46 26 L78 56 L120 8 L168 60 L206 32 L260 84 Z" fill="currentColor"/>' },
    /* 달 */
    { w: 58, h: 58, x: 78, y: 'top', svg:
      '<path d="M40 4 a26 26 0 1 0 14 46 a20 20 0 1 1 -14 -46 Z" fill="currentColor"/>' },
  ],
};

/* 눈·비·벚꽃·별. 조각을 뿌리고 그림을 놓습니다. CSS 가 움직입니다. */
AL.paintScene = function(kind){
  var old = document.querySelector('.scene');
  if (old) old.remove();
  if (!kind || kind === 'none') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var counts = { snow:34, rain:46, petals:20, stars:60 };
  var n = counts[kind] || 0;
  if (!n) return;

  var box = document.createElement('div');
  box.className = 'scene ' + kind;

  var html = '';
  for (var i = 0; i < n; i++) {
    var left = Math.random() * 100;
    if (kind === 'stars') {
      html += '<i style="left:' + left.toFixed(2) + '%;top:' + (Math.random()*55).toFixed(2) +
              '%;animation-duration:' + (1.6 + Math.random()*2.6).toFixed(2) +
              's;animation-delay:' + (Math.random()*3).toFixed(2) + 's"></i>';
    } else {
      var dur = kind === 'rain' ? (0.7 + Math.random()*0.7) : (7 + Math.random()*9);
      html += '<i style="left:' + left.toFixed(2) + '%;animation-duration:' + dur.toFixed(2) +
              's;animation-delay:-' + (Math.random()*dur).toFixed(2) +
              's;transform:scale(' + (0.6 + Math.random()*0.8).toFixed(2) + ')"></i>';
    }
  }

  // 바닥에 쌓인 것
  if (kind === 'snow' || kind === 'rain' || kind === 'petals') {
    html += '<div class="ground"></div>';
  }

  // 계절 그림
  (AL.SCENE_PROPS[kind] || []).forEach(function(p){
    var pos = (p.y === 'top')
      ? 'top:6%;right:' + (100 - p.x - 12) + '%;bottom:auto'
      : 'left:' + p.x + '%';
    html += '<span class="prop" style="' + pos + '">' +
      '<svg width="' + p.w + '" height="' + p.h + '" viewBox="0 0 ' + p.w + ' ' + p.h + '" ' +
      'xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + p.svg + '</svg></span>';
  });

  box.innerHTML = html;
  document.body.appendChild(box);
};

/* 화면이 뜨자마자 부릅니다. 서버를 안 기다립니다. */
AL.bootTheme = function(){
  return AL.applyTheme(AL.readThemeCache());
};

/* 서버에서 읽어와 다시 칠합니다. */
AL.loadTheme = async function(){
  try {
    var res = await AL.sb.from('account_settings')
      .select('theme_mode, theme_color, bubble_style, scene, lang, ' +
              'font_scale, font_weight, font_face')
      .maybeSingle();

    /* 🔴 2026-09-19 — 아직 없는 칸이 있으면 옛 칸들만 읽습니다.
       ⚠ 여기서 그냥 포기하면 색과 모양까지 기본으로 돌아갑니다. */
    if (res.error && /schema cache|column/i.test(res.error.message || '')) {
      console.warn('[theme] 아직 없는 칸이 있습니다. 옛 칸만 읽습니다.');
      res = await AL.sb.from('account_settings')
        .select('theme_mode, theme_color, bubble_style, scene, lang').maybeSingle();
    }
    if (res.error || !res.data) return AL.readThemeCache();

    // 언어도 함께 맞춥니다. 다른 기기에서 바꿨을 수 있습니다.
    if (res.data.lang && res.data.lang !== AL.langPref) {
      AL.langPref = res.data.lang;
      AL.lang = AL.resolveLang(res.data.lang);
      try { localStorage.setItem(AL.LANG_KEY, res.data.lang); } catch (e) {}
      AL.paintText();
    }
    var t = {
      mode: res.data.theme_mode, color: res.data.theme_color,
      bubble: res.data.bubble_style, scene: res.data.scene,
      fs: res.data.font_scale || 'md',
      fw: res.data.font_weight || 'normal',
      ff: res.data.font_face || 'system',
    };
    try { localStorage.setItem(AL.THEME_KEY, JSON.stringify(t)); } catch (e) {}
    return AL.applyTheme(t);
  } catch (e) { return AL.readThemeCache(); }
};

AL.saveTheme = async function(t){
  AL.applyTheme(t);
  try { localStorage.setItem(AL.THEME_KEY, JSON.stringify(t)); } catch (e) {}
  var sess = await AL.sb.auth.getSession();
  var uid = sess.data.session ? sess.data.session.user.id : null;
  if (!uid) return;

  var row = {
    account_id: uid,
    theme_mode: t.mode, theme_color: t.color,
    bubble_style: t.bubble, scene: t.scene,
    font_scale: t.fs || 'md', font_weight: t.fw || 'normal',
    font_face: t.ff || 'system',
    updated_at: new Date().toISOString(),
  };

  var res = await AL.sb.from('account_settings')
    .upsert(row, { onConflict: 'account_id' });

  /* 🔴🔴 2026-09-19 — 없는 칸은 빼고 다시 보냅니다.

     무슨 일이 났나
       칸을 새로 만들었는데 Supabase 가 표 모양을 기억해두고 써서
       한동안 모릅니다.
         Could not find the 'font_face' column ... in the schema cache

     그때까지 **손님이 고른 것이 아예 저장이 안 되고 오류만 뜹니다.**
     화면은 이미 바뀌었는데 말이죠.

     ⚠ 없는 칸만 빼고 나머지는 저장합니다. 색과 모양은 지켜집니다.
     ⚠ 폰에는 이미 적어뒀으니(localStorage) 이 폰에서는 그대로 보입니다.
     ⚠ 캐시는 이 한 줄로 새로 읽게 할 수 있습니다.
         notify pgrst, 'reload schema'; */
  if (res.error && /schema cache|column/i.test(res.error.message || '')) {
    console.warn('[theme] 아직 없는 칸이 있습니다. 빼고 저장합니다:', res.error.message);
    ['font_face', 'font_weight', 'font_scale'].forEach(function(k){
      if ((res.error.message || '').indexOf(k) >= 0) delete row[k];
    });
    var res2 = await AL.sb.from('account_settings')
      .upsert(row, { onConflict: 'account_id' });
    if (res2.error) throw res2.error;
    return;
  }
  if (res.error) throw res.error;
};

/* 대화방이 자기 것을 갖고 있으면 그것으로 덮어씁니다. 비어 있으면 계정 기본. */
AL.applyLinkTheme = function(v){
  var base = AL.readThemeCache();
  AL.applyTheme({
    mode:   v.theme_mode   || base.mode,
    color:  v.theme_color  || base.color,
    bubble: v.bubble_style || base.bubble,
    scene:  v.scene        || base.scene,
  });
};

/* ── 방별 모양 고르개 ───────────────────────────────────────────────
   나 화면의 것과 같은 모양인데, 맨 위에 "내 기본 따르기"가 하나 더 있습니다.

     var picked = await AL.pickLinkTheme(current);
     picked === null            닫음
     picked === 'reset'         내 기본을 따르기로 함
     picked === {mode,color,…}  이 방만 이렇게

   ⚠ 고르는 즉시 화면이 바뀝니다. 미리보기를 따로 안 봐도 됩니다.
------------------------------------------------------------------ */
AL.THEME_OPTS = {
  mode:   [['dark','thDark'], ['light','thLight'], ['auto','thAuto']],
  /* 🔴 2026-09-19 — 또렷하게 읽히는 셋을 **맨 앞**에 둡니다.
     "고를 만한 색이 없다" 는 말씀은 대개 뒤쪽까지 안 보셔서 나옵니다.
     잘 읽히는 것이 먼저 보여야 합니다. */
  color:  [['sky','thSky'], ['white','thWhite'], ['crisp','thCrisp'], ['cream','thCream'], ['slate','thSlate'],
           ['midnight','thMidnight'], ['paper','thPaper'], ['forest','thForest'],
           ['dusk','thDusk'], ['ink','thInk'],
           ['pitch','thPitch'], ['abyss','thAbyss'],
           ['midnite','thMidnite'], ['charcoal','thCharcoal'],
           ['bluegrey','thBluegrey'], ['sage','thSage'],
           ['sand','thSand'], ['clay','thClay'],
           ['bluegrey2','thBluegrey2'], ['sage2','thSage2']],
  bubble: [['round','thRound'], ['square','thSquare'], ['tail','thTail'], ['outline','thOutline']],
  /* 🔴 2026-09-19 — 글씨 크기와 굵기 */
  fs:     [['md','fsMd'], ['lg','fsLg'], ['xl','fsXl']],
  fw:     [['normal','fwNormal'], ['bold','fwBold']],
  ff:     [['system','ffSystem'], ['gothic','ffGothic'],
           ['myeongjo','ffMyeongjo'], ['dotum','ffDotum'], ['hand','ffHand']],
  scene:  [['none','thNone'], ['snow','thSnow'], ['rain','thRain'],
           ['petals','thPetals'], ['stars','thStars']],
};

AL.pickLinkTheme = function(current){
  return new Promise(function(resolve){
    var base = AL.readThemeCache();
    var cur = {
      mode:   (current && current.mode)   || base.mode,
      color:  (current && current.color)  || base.color,
      bubble: (current && current.bubble) || base.bubble,
      scene:  (current && current.scene)  || base.scene,
    };
    var custom = !!(current && (current.mode || current.color || current.bubble || current.scene));

    var bg = document.createElement('div'); bg.className = 'pk-bg';
    var sheet = document.createElement('div'); sheet.className = 'pk';
    document.body.appendChild(bg); document.body.appendChild(sheet);

    var done = false;
    function close(val){
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      bg.remove(); sheet.remove();
      // 닫기만 했으면 원래대로 되돌립니다.
      if (val === null) AL.applyLinkTheme(current ? {
        theme_mode: current.mode, theme_color: current.color,
        bubble_style: current.bubble, scene: current.scene,
      } : {});
      resolve(val);
    }
    function onKey(e){ if (e.key === 'Escape') close(null); }
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', function(){ close(null); });

    function draw(){
      sheet.innerHTML = '';
      var grip = document.createElement('div'); grip.className = 'grip';
      sheet.appendChild(grip);

      var h = document.createElement('p'); h.className = 'pk-title';
      h.textContent = AL.t('thThisChat'); sheet.appendChild(h);
      var note = document.createElement('p'); note.className = 'pk-note';
      note.textContent = AL.t('thPerChatNote'); sheet.appendChild(note);

      var reset = document.createElement('button');
      reset.className = 'pk-opt' + (custom ? '' : ' cur');
      reset.textContent = AL.t('thFollowMine');
      reset.addEventListener('click', function(){ close('reset'); });
      sheet.appendChild(reset);

      var sep = document.createElement('div'); sep.className = 'pk-sep';
      sheet.appendChild(sep);

      Object.keys(AL.THEME_OPTS).forEach(function(kind){
        var lab = document.createElement('p');
        lab.className = 'pk-note';
        lab.style.margin = '0 0 7px';
        lab.textContent = AL.t({ mode:'thMode', color:'thColor',
                                 bubble:'thBubble', scene:'thScene' }[kind]);
        sheet.appendChild(lab);

        var row = document.createElement('div');
        row.className = 'swatches';
        row.style.marginBottom = '16px';
        AL.THEME_OPTS[kind].forEach(function(o){
          var b = document.createElement('button');
          b.className = 'sw sw-' + o[0] + (cur[kind] === o[0] ? ' on' : '');
          if (kind === 'color') {
            var d = document.createElement('span'); d.className = 'dot'; b.appendChild(d);
          }
          b.appendChild(document.createTextNode(AL.t(o[1])));
          b.addEventListener('click', function(){
            cur[kind] = o[0];
            custom = true;
            AL.applyTheme(cur);     // 고르는 즉시 보입니다
            draw();
          });
          row.appendChild(b);
        });
        sheet.appendChild(row);
      });

      var go = document.createElement('button');
      go.className = 'pk-go';
      go.style.width = '100%';
      go.textContent = AL.t('save') || '저장';
      go.addEventListener('click', function(){ close(cur); });
      sheet.appendChild(go);
    }

    AL.applyTheme(cur);
    draw();
  });
};

/* ── 데이터 아끼기 ──────────────────────────────────────────────────
   ⚠ 손님이 모르고 쓰다가 요금을 보면 그때 앱을 지웁니다.
     얼마나 썼는지 보여주고, 아낄 방법을 고를 수 있어야 합니다.

   ⚠ 브라우저는 "와이파이인가" 를 정확히 알려주지 않습니다.
     navigator.connection 이 있는 기기에서만 압니다(안드로이드 크롬 등).
     모르면 막지 않습니다. 잘못 막는 것보다 낫습니다.
------------------------------------------------------------------ */
AL.DATA_DEFAULT = {
  video_wifi_only: true, low_bitrate: false,
  media_wifi_only: false, warn_mb: 500,
};

AL.dataPrefs = Object.assign({}, AL.DATA_DEFAULT);

AL.loadDataPrefs = async function(){
  try {
    var res = await AL.sb.from('account_settings')
      .select('video_wifi_only, low_bitrate, media_wifi_only, warn_mb').maybeSingle();
    if (res.data) AL.dataPrefs = Object.assign({}, AL.DATA_DEFAULT, res.data);
  } catch (e) {}
  return AL.dataPrefs;
};

AL.saveDataPref = async function(key, val){
  AL.dataPrefs[key] = val;
  var sess = await AL.sb.auth.getSession();
  var uid = sess.data.session ? sess.data.session.user.id : null;
  if (!uid) return;
  var patch = { account_id: uid, updated_at: new Date().toISOString() };
  patch[key] = val;
  var res = await AL.sb.from('account_settings').upsert(patch, { onConflict: 'account_id' });
  if (res.error) throw res.error;
};

/* 지금 와이파이인가. 모르면 null 을 돌려줍니다(막지 않습니다). */
AL.onWifi = function(){
  var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!c || !c.type) return null;
  return c.type === 'wifi' || c.type === 'ethernet';
};

/* 이번 달 쓴 양 */
AL.dataUsage = async function(days){
  try {
    var res = await AL.sb.rpc('my_data_usage', { p_days: days || 30 });
    return (res.data || [])[0] || null;
  } catch (e) { return null; }
};

/* ── 앱 전체 알림 ───────────────────────────────────────────────────
   어느 화면에 있든 새 메시지가 오면 소리·진동이 납니다.
   화면마다 따로 붙이면 화면을 하나 더 만들 때마다 잊습니다. 여기 한 번만 둡니다.

   쓰는 법 — 화면에서 AL.startAlerts() 한 줄이면 됩니다.
     연락처·대화처럼 자기가 직접 처리하는 화면은 onMessage 를 넘겨 가로챕니다.

   ⚠ 브라우저를 떠나면(다른 앱을 쓰면) 이건 못 돕니다.
     그건 웹푸시(2단계)와 FCM(3단계)의 일입니다.
------------------------------------------------------------------ */
AL._alertWatcher = null;
AL._mySideIds = [];
AL._lastSeenTotal = null;

/* 많이 썼으면 한 번 알려줍니다.
   ⚠ 하루에 한 번만. 볼 때마다 뜨면 성가십니다. */
AL.checkDataWarn = async function(){
  try {
    await AL.loadDataPrefs();
    if (!AL.dataPrefs.warn_mb) return;
    var key = 'alias_data_warned';
    var today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(key) === today) return;

    var u = await AL.dataUsage(30);
    if (!u) return;
    var mb = Number(u.total_bytes || 0) / 1024 / 1024;
    if (mb < AL.dataPrefs.warn_mb) return;

    localStorage.setItem(key, today);
    alert(AL.t('dtOverWarn', { used: AL.fmtBytes(u.total_bytes) }));
  } catch (e) {}
};

AL.startAlerts = function(opts){
  opts = opts || {};
  if (AL._alertWatcher) return;   // 한 화면에 두 번 붙지 않게

  AL.checkDataWarn();

  /* ⚠ 2026-09-08: 앱에서 열렸으면 기기 번호를 등록합니다.
     startAlerts 는 거의 모든 화면이 부르므로 여기 붙이면 빠짐이 없습니다.
     브라우저에서는 registerPush 가 스스로 아무 일도 안 하고 돌아옵니다.
     한 번만 하면 되므로 자물쇠를 하나 둡니다. */
  if (!AL._pushTried) {
    AL._pushTried = true;
    AL.registerPush().catch(function(){});
  }

  // 내 side id 를 알아둬야 "내가 보낸 것"을 걸러낼 수 있습니다.
  AL.sb.rpc('my_contacts').then(function(res){
    var rows = (res && res.data) || [];
    AL._mySideIds = rows.map(function(r){ return r.my_side_id; });
    AL._lastSeenTotal = rows.reduce(function(a, r){ return a + (r.unread || 0); }, 0);
  }).catch(function(){});

  AL._alertWatcher = AL.watchMessages(function(m){
    if (AL._mySideIds.indexOf(m.sender_side_id) >= 0) return;   // 내가 보낸 것
    if (opts.onMessage && opts.onMessage(m) === true) return;    // 화면이 직접 처리함
    AL.alertNew();
  });

  // ⚠ 실시간이 끊겨도 알아채게, 개수를 견주는 길을 하나 더 둡니다.
  //   함정 ㉚ — 실시간만 믿으면 조용히 못 받는 시간이 생깁니다.
  if (opts.poll !== false) {
    setInterval(function(){
      if (document.visibilityState !== 'visible') return;
      AL.sb.rpc('my_contacts').then(function(res){
        var rows = (res && res.data) || [];
        AL._mySideIds = rows.map(function(r){ return r.my_side_id; });
        var total = rows.reduce(function(a, r){ return a + (r.unread || 0); }, 0);
        if (AL._lastSeenTotal !== null && total > AL._lastSeenTotal) {
          if (!opts.onCount || opts.onCount(total) !== true) AL.alertNew();
        }
        AL._lastSeenTotal = total;
        if (opts.onPoll) opts.onPoll(rows);
      }).catch(function(){});
    }, opts.pollMs || 20000);
  }
};

/* 날짜 구분선에 쓰는 표기 */
AL.fmtDaySep = function(iso){
  var d = new Date(iso), now = new Date();
  var same = function(a,b){
    return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
  };
  if (same(d, now)) return AL.t('chatToday');
  var y = new Date(now); y.setDate(y.getDate()-1);
  if (same(d, y)) return AL.t('chatYesterday');
  return d.toLocaleDateString(AL.lang === 'kr' ? 'ko-KR' : 'en-US',
    { year:'numeric', month:'long', day:'numeric', weekday:'short' });
};

/* 말풍선 옆 시각 */
AL.fmtClock = function(iso){
  var d = new Date(iso), p = function(n){ return String(n).padStart(2,'0'); };
  return p(d.getHours()) + ':' + p(d.getMinutes());
};

AL.sameDay = function(a, b){
  var x = new Date(a), y = new Date(b);
  return x.getFullYear()===y.getFullYear() && x.getMonth()===y.getMonth() && x.getDate()===y.getDate();
};

/* Edge Function 부르기 — 토큰을 실어 보냅니다.
   ⚠ 함정 ⑤ · ⑥ — 함수끼리 부를 때도 Authorization 이 필요하고, 토큰은 한 시간쯤이면
     만료됩니다. getSession() 이 알아서 갱신해 주므로 매번 새로 읽습니다. */
AL.callFn = async function(name, body){
  var sess = await AL.sb.auth.getSession();
  var token = sess.data.session ? sess.data.session.access_token : null;
  if (!token) throw new Error(AL.t('errNotLoggedIn'));
  var res = await fetch(AL.SUPABASE_URL + '/functions/v1/' + name, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token,
      'apikey': AL.SUPABASE_ANON,
    },
    body: JSON.stringify(body || {}),
  });
  var out = await res.json().catch(function(){ return {}; });
  if (!res.ok || out.error) {
    // 서버가 함께 보낸 단서를 그대로 보여줍니다. 안 그러면 화면에
    // "not_your_link" 한 마디만 남아서 원인을 못 찾습니다.
    var extra = [];
    ['detail','sidesFound','uidHead','sideHeads'].forEach(function(k){
      if (out[k] !== undefined) extra.push(k + '=' + JSON.stringify(out[k]));
    });
    throw new Error((out.error || ('HTTP ' + res.status)) +
                    (extra.length ? ' (' + extra.join(' · ') + ')' : ''));
  }
  return out;
};

/* 초대 주소. 화면 파일들이 같은 폴더에 있다고 봅니다. */
/* =====================================================================
   🔴🔴 2026-09-19 신설 — 다른 앱으로 보내기

   앱 화면(웹뷰)에서는 navigator.share 가 **안 됩니다.** 공유창이 안
   뜨고 조용히 넘어가서, 손님은 "왜 아무 일도 안 일어나지" 하게 됩니다.
   인쇄·내려받기와 같은 자리입니다(함정 98).

   ⚠ 초대 링크를 보내는 길은 **이 앱에서 제일 중요한 길**입니다.
     사람을 데려오는 유일한 방법이니까요. 여기가 막히면 손님이 안 늘어납니다.

   ⚠ 옛 APK 에는 창구가 없습니다. 있는지부터 보고, 없으면 복사로
     넘어갑니다. 그때는 **복사했다고 말은 해줘야** 합니다.
   ===================================================================== */
/* 🔴 2026-09-19 — 어느 길로 갔는지 남깁니다.
   "안 된다" 는 말씀만으로는 APK 문제인지 코드 문제인지 알 수 없습니다.
   화면이 이 값을 보고 손님께 알려드립니다(함정 76). */
AL._shareWhy = '';

AL.shareText = async function(text, opts){
  opts = opts || {};
  AL._shareWhy = '';

  /* ① 앱이면 자바 창구 */
  try {
    if (!window.AliasNative) {
      AL._shareWhy = '앱 창구(AliasNative)가 없습니다';
    } else if (typeof AliasNative.shareText !== 'function') {
      AL._shareWhy = '이 앱 판에는 보내기 창구가 없습니다 (APK 를 새로 만드셔야 합니다)';
    } else {
      AliasNative.shareText(text, opts.title || '');
      return 'app';
    }
  } catch (e) {
    AL._shareWhy = '앱 창구 오류: ' + ((e && e.message) || String(e));
    console.warn('[share] 자바 창구 실패', e);
  }

  /* ②' 🔴 2026-12-05 — 아이폰 앱 · 웹: 카카오톡 · 문자 · 밴드 … 고르는 보내기 창(weave_share.js)
     (휴대폰 공유창은 그 창의 「더 보기」로 남겨 둡니다.) 창을 못 불러오면 예전처럼 ② ③ 으로 갑니다. */
  try {
    if (!window.WShare) await new Promise(function(ok){ var sc = document.createElement('script'); sc.src = 'weave_share.js?v=20261205b'; sc.onload = ok; sc.onerror = ok; document.head.appendChild(sc); setTimeout(ok, 4000); });
    if (window.WShare) { WShare.text(text, opts.title || ''); return 'sheet'; }
  } catch (e) { console.warn('[share] 보내기 창 실패', e); }

  /* ② 브라우저면 웹 공유 */
  try {
    if (navigator.share) {
      await navigator.share({ text: text, title: opts.title || undefined });
      return 'web';
    }
    AL._shareWhy += ' / 이 화면은 웹 공유도 못 합니다';
  } catch (e) {
    /* 손님이 취소한 것도 여기로 옵니다. 그건 실패가 아닙니다. */
    if (e && e.name === 'AbortError') return 'cancel';
    AL._shareWhy += ' / 웹 공유도 실패: ' + ((e && e.message) || String(e));
    console.warn('[share] 웹 공유 실패', e);
  }

  /* ③ 둘 다 안 되면 복사 */
  if (opts.btn) AL.copyText(text, opts.btn);
  else { try { await navigator.clipboard.writeText(text); } catch (e) {} }
  return 'copy';
};

/* =====================================================================
   🔴🔴 2026-09-21 신설 — 지금 어디서 돌고 있나 (웹 · 안드로이드 앱 · 아이폰 앱)

   왜 필요한가
     부름은 **웹과 앱이 같은 화면 파일**을 씁니다. 그런데 결제는 달라야
     합니다.
       브라우저          PayPal · 이니시스 (지금 그대로)
       안드로이드 앱      Google Play 결제
       아이폰 앱         Apple 결제
     스토어에 올린 앱 안에서 다른 결제를 쓰면 스토어 수수료를 그대로
     내면서 결제사 수수료까지 따로 내게 됩니다. 심사에서 떨어질 수도
     있습니다(2026-09-21 조사).

   ⚠ 앱 안에서 "웹에서 사세요" 라고 안내하면 안 됩니다. 구글·애플이
     막는 행위이고, 구글은 2026-12-31 부터 그 링크에도 수수료를 받습니다.
   ===================================================================== */
AL.platform = function(){
  try {
    if (window.Capacitor && typeof Capacitor.isNativePlatform === 'function' &&
        Capacitor.isNativePlatform()) {
      var p = (typeof Capacitor.getPlatform === 'function') ? Capacitor.getPlatform() : '';
      if (p === 'ios') return 'ios';
      return 'android';
    }
  } catch (e) {}
  /* Capacitor 가 안 보여도 우리 자바 창구가 있으면 안드로이드 앱입니다. */
  if (window.AliasNative) return 'android';
  return 'web';
};

/* 스토어에 등록할 상품 번호 — Play Console · App Store Connect 에서
   **이 이름 그대로** 만들어야 합니다.
   ⚠ 한 번 만든 상품 번호는 바꿀 수 없습니다. 지우고 같은 이름으로 다시
     만들 수도 없습니다. 신중하게 정했습니다. */
AL.STORE_SKUS = {
  /* ⚠ 2026-09-27 — 3개월 상품을 실수로 지웠습니다. 구글은 한 번 쓴
     상품 번호를 **다시 쓰지 못하게** 합니다. 그래서 뒤에 _a 를 붙여
     새로 만들었습니다. 세 곳(여기·BillingBridge.java·서버 함수)이
     모두 같아야 합니다. */
  3:  'burum_plan_3m_a',
  6:  'burum_plan_6m',
  12: 'burum_plan_12m',
};

/* 🔴 2026-09-28 — 추가 용량 1GB · 3개월. 수량은 구글 결제창에서 고릅니다.
   ⚠ 이 번호도 Play Console · 서버와 **같아야** 하고, 지우면 다시 못 씁니다. */
AL.STORE_STORAGE_SKU = 'burum_storage_1gb_3m';

AL.storeBuyStorage = async function(){
  if (window.AliasNative && typeof AliasNative.storeBuy === 'function') {
    AliasNative.storeBuy(AL.STORE_STORAGE_SKU);
    return 'started';     // 결과는 AL.onStoreEvent 로 옵니다
  }
  var e = new Error(AL.t('sgWebOnly'));
  e.code = 'store_not_ready';
  throw e;
};

/* 스토어 결제를 부릅니다.
   ⚠ 지금은 비어 있습니다. Play Console 에 상품을 등록한 뒤(앱을 한 번
     올려야 만들 수 있습니다) 결제 창구를 붙입니다.
   ⚠ 결제가 끝나면 앱이 영수증을 서버로 보내고, **서버가 구글·애플에
     진짜인지 확인한 뒤에만** 이용권을 늘립니다. 앱의 말만 믿으면 가짜
     신호로 공짜 이용권을 받을 수 있습니다. */
AL.storeBuy = async function(months){
  var sku = AL.STORE_SKUS[months];
  if (!sku) throw new Error('없는 상품입니다: ' + months);

  if (window.AliasNative && typeof AliasNative.storeBuy === 'function') {
    AliasNative.storeBuy(sku);
    return 'started';     // 결과는 AL.onStoreEvent 로 옵니다
  }
  var e = new Error(AL.t('stSoon'));
  e.code = 'store_not_ready';
  throw e;
};

/* =====================================================================
   🔴🔴 2026-09-24 신설 — 스토어 결제 결과를 받는 곳

   자바(BillingBridge)가 결제 결과를 여기로 넘겨줍니다.

     storePurchase   결제가 끝나 영수증이 왔습니다   ← 서버로 보내야 합니다
     storeCanceled   손님이 그만두었습니다
     storePending    편의점 결제처럼 아직 확정 전입니다
     storeError      무언가 잘못됐습니다

   🔴 영수증은 **서버가 구글에 직접 확인**합니다. 앱이 "결제했어요" 라고
     한 말을 믿으면 가짜 신호로 공짜 이용권을 받을 수 있습니다.

   ⚠ 확인이 끝나면 **반드시 storeConsume 을 불러야** 합니다. 안 부르면
     손님이 같은 이용권을 두 번 못 삽니다.

   ⚠ 화면(alias_buy.html)이 AL.onStoreDone 을 정해두면 결과를 받아
     손님께 보여줍니다.
   ===================================================================== */
AL.onStoreEvent = async function(ev){
  ev = ev || {};
  console.log('[store]', ev.kind, ev.sku || '');

  if (ev.kind === 'storeCanceled') {
    if (AL.onStoreDone) AL.onStoreDone({ ok: false, canceled: true });
    return;
  }
  if (ev.kind === 'storePending') {
    if (AL.onStoreDone) AL.onStoreDone({ ok: false, pending: true });
    return;
  }
  if (ev.kind === 'storeError') {
    if (AL.onStoreDone) AL.onStoreDone({ ok: false, error: ev.a || '', code: ev.code });
    return;
  }
  /* 🔴 2026-10-01 — "이미 가진 상품" = 정리 안 된 영수증이 남아 있습니다.
     자바(버전 12)가 그 영수증을 곧 다시 넘겨주고, 서버가 확인 · 정리합니다. */
  if (ev.kind === 'storeOwned') {
    if (AL.onStoreDone) AL.onStoreDone({ ok: false, owned: true, code: ev.code });
    return;
  }
  if (ev.kind !== 'storePurchase') return;

  /* 영수증을 서버로 보냅니다 */
  try {
    var sess = await AL.sb.auth.getSession();
    if (!sess.data.session) throw new Error(AL.t('errNotLoggedIn'));

    var res = await fetch(AL.SUPABASE_URL + '/functions/v1/alias-plan-google-verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + sess.data.session.access_token,
      },
      body: JSON.stringify({
        productId: ev.sku,
        purchaseToken: ev.a,
        orderId: ev.b || null,
      }),
    });
    var out = await res.json();

    /* 🔴 2026-09-27 — 취소·환불된 영수증은 **정리만** 합니다.
       서버가 구글에 물어 "취소됐다" 고 하면(consume: true) 아무것도 드리지 않고
       영수증만 치웁니다. 안 치우면 구글이 "이미 보유한 아이템" 으로 여겨
       **그 상품을 영영 다시 못 삽니다.** (2026-09-27 실제로 겪었습니다) */
    if (out && out.consume) {
      try {
        if (window.AliasNative && typeof AliasNative.storeConsume === 'function') {
          AliasNative.storeConsume(ev.a);
        }
      } catch (e) { console.warn('[store] 영수증 정리 실패', e); }
      console.log('[store] 취소·환불된 영수증을 정리했습니다:', ev.sku);
      if (AL.onStoreDone) AL.onStoreDone({ ok: false, cleared: true, sku: ev.sku });
      return;
    }

    if (!res.ok || !out.ok) {
      /* ⚠ 여기서 consume 하지 않습니다. 영수증을 살려두어야 다음에
         앱을 다시 켤 때 한 번 더 보낼 수 있습니다(구제). */
      console.error('[store] 서버 확인 실패:', out);
      if (AL.onStoreDone) AL.onStoreDone({ ok: false, error: out.error || '' });
      return;
    }

    /* 🔴 확인됐으니 영수증을 정리합니다. 이걸 빼면 다시 못 삽니다. */
    try {
      if (window.AliasNative && typeof AliasNative.storeConsume === 'function') {
        AliasNative.storeConsume(ev.a);
      }
    } catch (e) { console.warn('[store] 영수증 정리 실패', e); }

    AL._plan = null;     // 이용권을 다시 읽게 합니다
    AL._cap = null;      // 🔴 2026-09-28 — 한도도 다시 읽게 합니다
    if (AL.onStoreDone) AL.onStoreDone({ ok: true, months: out.months, already: out.already,
                                         storageGb: out.storageGb, until: out.until,
                                         sku: ev.sku });

  } catch (e) {
    console.error('[store] 영수증 보내기 실패', e);
    if (AL.onStoreDone) AL.onStoreDone({ ok: false, error: e.message || String(e) });
  }
};

/* 🔴🔴 2026-10-01 — 결제 수리판(앱 버전 12)과 짝
   storeFlush    화면이 준비됐다고 알려, 줄에 서 있던 영수증을 바로 받습니다
   storeRecover  못 끝낸 영수증을 다시 찾아 달라고 합니다(구매 화면이 열릴 때)
   ⚠ 옛 앱(버전 11)에는 없습니다. 있는지 보고 부르므로 옛 앱도 그대로 됩니다. */
AL.storeFlush = function(){
  try { if (window.AliasNative && typeof AliasNative.storeFlush === 'function') AliasNative.storeFlush(); } catch (e) {}
};
AL.storeRecover = function(){
  try { if (window.AliasNative && typeof AliasNative.storeRecover === 'function') AliasNative.storeRecover(); } catch (e) {}
};
/* 화면이 다 읽힌 뒤 한 번 — 앱을 다시 켰을 때 넘기지 못한 영수증을 받습니다 */
if (document.readyState === 'complete') setTimeout(AL.storeFlush, 800);
else window.addEventListener('load', function(){ setTimeout(AL.storeFlush, 800); });

/* 🔴🔴 2026-10-01 — 에일리어스콜에서 이어온 대화(?bridged=1)면 맨 위에 안내 띠
   "부름으로 연결되었습니다. 사용하세요." — 몇 초 뒤 또는 누르면 사라집니다.
   ⚠ 한 번만 보이게 주소에서 bridged 를 지웁니다(새로고침 · 뒤로 가기에 다시 안 뜸). */
AL.bridgedBanner = function(){
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('bridged') !== '1') return;
    q.delete('bridged');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash);
    var en = AL.lang === 'en';
    var b = document.createElement('div');
    b.setAttribute('role', 'status');
    b.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top,0px));z-index:9999;' +
      'background:#1F8A5B;color:#fff;border-radius:14px;padding:13px 16px;font-size:15px;font-weight:800;line-height:1.45;' +
      'box-shadow:0 10px 28px rgba(0,0,0,.35);text-align:center;cursor:pointer;transition:opacity .4s';
    b.textContent = en ? '🎉 You are now connected on Burum. Go ahead and chat!' : '🎉 부름으로 연결되었습니다. 사용하세요.';
    var gone = function(){ b.style.opacity = '0'; setTimeout(function(){ b.remove(); }, 450); };
    b.addEventListener('click', gone);
    (document.body || document.documentElement).appendChild(b);
    setTimeout(gone, 6000);
  } catch (e) {}
};
if (document.readyState === 'complete') AL.bridgedBanner();
else window.addEventListener('load', AL.bridgedBanner);


/* =====================================================================
   🔴🔴 2026-11-01 — 접속요청 판 (AL.requestSheet)
   받은 접속신청 · 보낸 접속요청을 탭 두 개로 한 판에. 받은 것은 [승인하고 바로 접속],
   보낸 것이 승인되면 [바로 접속]. 새로 보내기는 alias_requests.html 로.
   단추 숫자 = 받은 신청 수 + 상대가 승인했지만 아직 안 열어 본 보낸 요청 수
   ===================================================================== */
AL._rqSeenKey = 'burum_rq_seen_accepted';
AL._rqSeen = function(){ try { return JSON.parse(localStorage.getItem(AL._rqSeenKey) || '[]') || []; } catch (e) { return []; } };
AL._rqMarkSeen = function(id){ try { var a = AL._rqSeen(); if (a.indexOf(id) < 0) { a.push(id); localStorage.setItem(AL._rqSeenKey, JSON.stringify(a.slice(-200))); } } catch (e) {} };
AL._rqLoad = async function(){
  var inb = [], sent = [];
  try { var r1 = await AL.sb.rpc('nick_requests_inbox'); inb = (r1 && r1.data) || []; } catch (e) {}
  try { var r2 = await AL.sb.rpc('nick_requests_sent'); sent = (r2 && r2.data) || []; } catch (e) {}
  var seen = AL._rqSeen();
  var fresh = sent.filter(function(x){ return x.status === 'accepted' && x.link_id && seen.indexOf(x.id) < 0; });
  return { inb: inb, sent: sent, fresh: fresh };
};
AL.requestBadge = async function(){
  if (!AL._rqVis) { AL._rqVis = true; document.addEventListener('visibilitychange', function(){ if (!document.hidden) AL.requestBadge(); }); }
  try {
    var b = document.getElementById('alReqBtn');
    if (!b) { AL._rqTry = (AL._rqTry || 0) + 1; if (AL._rqTry < 10) setTimeout(AL.requestBadge, 300); return; }
    var d = await AL._rqLoad();
    b = document.getElementById('alReqBtn') || b;
    var n = d.inb.length + d.fresh.length, en = AL.lang === 'en';
    b.textContent = (en ? '📨 Requests' : '📨 접속요청') + (n ? ' ' + n : '');
    b.style.background = n ? 'rgba(242,201,76,.22)' : 'rgba(128,128,128,.12)';
    b.style.borderColor = n ? 'rgba(242,201,76,.6)' : 'rgba(128,128,128,.35)';
  } catch (e) {}
};
AL.requestSheet = async function(startTab){
  var en = AL.lang === 'en';
  function L(k, e){ return en ? e : k; }
  var old = document.getElementById('rqSheet'); if (old) old.remove();
  var oldBg = document.getElementById('rqSheetBg'); if (oldBg) oldBg.remove();
  var bg = document.createElement('div'); bg.className = 'pk-bg'; bg.id = 'rqSheetBg'; bg.style.zIndex = '58';
  var sh = document.createElement('div'); sh.className = 'pk'; sh.id = 'rqSheet'; sh.style.zIndex = '59'; sh.style.maxHeight = '86vh';
  document.body.appendChild(bg); document.body.appendChild(sh);
  function close(){ bg.remove(); sh.remove(); document.removeEventListener('keydown', onKey); AL.requestBadge(); }
  function onKey(e){ if (e.key === 'Escape') close(); }
  document.addEventListener('keydown', onKey);
  bg.addEventListener('click', close);
  var css = '<style>' +
    '#rqSheet .rq-tabs{display:flex;gap:6px;margin:0 0 12px}' +
    '#rqSheet .rq-tabs button{flex:1;padding:11px 6px;border-radius:11px;font-size:14px;font-weight:800;font-family:inherit;cursor:pointer;background:var(--raise2);color:var(--text);border:1px solid var(--line)}' +
    '#rqSheet .rq-tabs button.on{background:rgba(143,227,176,.2);color:#8FE3B0;border-color:rgba(143,227,176,.55)}' +
    '#rqSheet .rq-tabs b{display:inline-block;min-width:20px;padding:0 6px;margin-left:5px;border-radius:999px;background:#F2C94C;color:#1a1a1a;font-size:12px;line-height:20px}' +
    '#rqSheet .c{border:1px solid var(--line);border-radius:13px;padding:12px 13px;margin:0 0 9px;background:var(--raise2)}' +
    '#rqSheet .c.new{border-color:rgba(242,201,76,.7)}' +
    '#rqSheet .t{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px}' +
    '#rqSheet .st{margin-left:auto;font-size:11.5px;font-weight:800;padding:2px 9px;border-radius:999px;background:rgba(128,128,128,.18)}' +
    '#rqSheet .st.pending{background:rgba(242,201,76,.16);color:#F2C94C}' +
    '#rqSheet .st.accepted{background:rgba(143,227,176,.18);color:#8FE3B0}' +
    '#rqSheet .n{margin:5px 0 0;font-size:13.5px;line-height:1.55;opacity:.9;word-break:break-word}' +
    '#rqSheet .w{font-size:11.5px;opacity:.6;margin-top:3px}' +
    '#rqSheet .a{display:flex;gap:7px;margin-top:10px;flex-wrap:wrap}' +
    '#rqSheet .a button{flex:1;min-width:76px;margin:0;padding:11px 6px;border-radius:10px;font-size:13.5px;font-weight:800;font-family:inherit;cursor:pointer;background:rgba(128,128,128,.12);color:inherit;border:1px solid rgba(128,128,128,.35)}' +
    '#rqSheet .a button.go{flex:2;background:#2E9E6B;border-color:#2E9E6B;color:#fff}' +
    '#rqSheet .a button.bad{color:#FFB4B4;border-color:rgba(255,120,120,.4);background:rgba(255,120,120,.1)}' +
    '#rqSheet .e{opacity:.65;font-size:14px;padding:10px 2px 14px;line-height:1.6}' +
    '#rqSheet .ft{display:flex;gap:8px;margin-top:12px}' +
    '#rqSheet .ft button{flex:1;padding:13px;border-radius:11px;font-size:14px;font-weight:800;font-family:inherit;cursor:pointer;background:var(--raise2);color:var(--text);border:1px solid var(--line)}' +
    '#rqSheet .ft button.p{background:rgba(143,227,176,.18);color:#8FE3B0;border-color:rgba(143,227,176,.5)}' +
    '</style>';
  sh.innerHTML = css + '<div class="grip"></div><p class="pk-title" style="font-size:17px;font-weight:800">' + L('📨 접속요청', '📨 Requests') + '</p>' +
    '<div class="e">' + L('불러오는 중…', 'Loading…') + '</div>';
  var tab = startTab || null, d = null;
  function when(t){ try { return AL.fmtWhen ? AL.fmtWhen(t) : new Date(t).toLocaleString(); } catch (e) { return ''; } }
  function nickOf(k){ try { return decodeURIComponent(String(k || '').split('@')[0]); } catch (e) { return String(k || '').split('@')[0]; } }
  function goChat(link){ close(); location.href = 'alias_chat.html?link=' + encodeURIComponent(link); }
  async function reload(){ d = await AL._rqLoad(); if (!tab) tab = (d.inb.length || !d.fresh.length) ? 'in' : 'out'; paint(); }
  function paint(){
    var inN = d.inb.length, outN = d.fresh.length;
    var h = css + '<div class="grip"></div><p class="pk-title" style="font-size:17px;font-weight:800">' + L('📨 접속요청', '📨 Requests') + '</p>' +
      '<div class="rq-tabs"><button type="button" data-tab="in" class="' + (tab === 'in' ? 'on' : '') + '">' + L('받은 접속신청', 'Received') + (inN ? '<b>' + inN + '</b>' : '') + '</button>' +
      '<button type="button" data-tab="out" class="' + (tab === 'out' ? 'on' : '') + '">' + L('보낸 접속요청', 'Sent') + (outN ? '<b>' + outN + '</b>' : '') + '</button></div>';
    if (tab === 'in') {
      if (!inN) h += '<div class="e">' + L('받은 접속신청이 없습니다.<br>내 아이디를 알려 주면 상대가 신청을 보낼 수 있어요.', 'No requests for you.<br>Share your ID so people can send you one.') + '</div>';
      else h += d.inb.map(function(x){
        return '<div class="c new"><div class="t">' + AL.esc(x.from_name || L('(이름 없음)', '(no name)')) +
          (x.source === 'aliascall' ? '<span class="st">Aliascall</span>' : '') + '</div>' +
          (x.note ? '<p class="n">“' + AL.esc(x.note) + '”</p>' : '') +
          '<div class="w">' + AL.esc(when(x.created_at)) + '</div>' +
          '<div class="a"><button type="button" class="go" data-ok="' + AL.esc(x.id) + '">' + L('✓ 승인하고 바로 접속', '✓ Accept & open') + '</button>' +
          '<button type="button" data-no="' + AL.esc(x.id) + '">' + L('거절', 'Decline') + '</button>' +
          '<button type="button" class="bad" data-block="' + AL.esc(x.id) + '">' + L('차단', 'Block') + '</button></div></div>';
      }).join('');
    } else {
      var ST = { pending: L('기다리는 중', 'Waiting'), accepted: L('승인됨', 'Accepted'), closed: L('끝남', 'Closed'), canceled: L('거둠', 'Withdrawn') };
      if (!d.sent.length) h += '<div class="e">' + L('보낸 접속요청이 없습니다.', 'Nothing sent yet.') + '</div>';
      else h += d.sent.map(function(x){
        var isNew = d.fresh.some(function(f){ return f.id === x.id; });
        return '<div class="c' + (isNew ? ' new' : '') + '"><div class="t">→ ' + AL.esc(nickOf(x.to_key)) +
          '<span class="st ' + AL.esc(x.status) + '">' + AL.esc((isNew ? '🆕 ' : '') + (ST[x.status] || x.status)) + '</span></div>' +
          '<div class="w">' + AL.esc(L('내 별칭 ', 'As ') + (x.my_name || '')) + ' · ' + AL.esc(when(x.created_at)) + '</div>' +
          (x.note ? '<p class="n">“' + AL.esc(x.note) + '”</p>' : '') +
          (x.status === 'accepted' && x.link_id
            ? '<div class="a"><button type="button" class="go" data-chat="' + AL.esc(x.link_id) + '" data-rid="' + AL.esc(x.id) + '">' + L('💬 바로 접속', '💬 Open chat') + '</button></div>'
            : x.status === 'pending'
              ? '<div class="a"><button type="button" data-cancel="' + AL.esc(x.id) + '">' + L('요청 거두기', 'Withdraw') + '</button></div>' : '') +
          '</div>';
      }).join('');
    }
    h += '<div class="ft"><button type="button" class="p" data-new>' + L('＋ 새 접속요청 보내기', '＋ Send a request') + '</button><button type="button" data-x>' + L('닫기', 'Close') + '</button></div>';
    sh.innerHTML = h;
    sh.querySelectorAll('[data-tab]').forEach(function(b){ b.onclick = function(){ tab = b.getAttribute('data-tab'); paint(); }; });
    sh.querySelector('[data-x]').onclick = close;
    sh.querySelector('[data-new]').onclick = function(){ close(); location.href = 'alias_requests.html'; };
    sh.querySelectorAll('[data-ok]').forEach(function(b){ b.onclick = async function(){
      var list = []; try { list = await AL.loadAliases(); } catch (e) {}
      var p = list.length === 1 ? list[0] : await AL.pickAlias({ note: L('이 분에게 보일 내 별칭을 고르세요', 'Choose the alias this person will see') });
      if (!p) return;
      b.disabled = true;
      var r = await AL.sb.rpc('nick_request_answer', { p_id: b.getAttribute('data-ok'), p_answer: 'accept', p_persona: p.id, p_label: null });
      var out = (r && r.data) || {};
      if (r.error || !out.ok) { b.disabled = false; alert(out.error === 'gone' ? L('보낸 분이 별칭을 지워 연결할 수 없습니다.', 'The sender removed that alias.') : L('연결하지 못했습니다. 잠시 뒤 다시 해 주세요.', 'Could not connect. Please try again.')); return; }
      goChat(out.link_id);
    }; });
    sh.querySelectorAll('[data-no]').forEach(function(b){ b.onclick = async function(){
      if (!confirm(L('이 신청을 거절할까요? 상대에게는 따로 알리지 않습니다.', 'Decline this request? They will not be told.'))) return;
      await AL.sb.rpc('nick_request_answer', { p_id: b.getAttribute('data-no'), p_answer: 'decline', p_persona: null, p_label: null });
      reload();
    }; });
    sh.querySelectorAll('[data-block]').forEach(function(b){ b.onclick = async function(){
      if (!confirm(L('이 분의 신청을 앞으로 받지 않습니다. 상대에게는 알리지 않습니다.', 'You will no longer receive requests from them. They won\'t be told.'))) return;
      await AL.sb.rpc('nick_request_answer', { p_id: b.getAttribute('data-block'), p_answer: 'block', p_persona: null, p_label: null });
      reload();
    }; });
    sh.querySelectorAll('[data-chat]').forEach(function(b){ b.onclick = function(){ AL._rqMarkSeen(b.getAttribute('data-rid')); goChat(b.getAttribute('data-chat')); }; });
    sh.querySelectorAll('[data-cancel]').forEach(function(b){ b.onclick = async function(){
      await AL.sb.rpc('nick_request_cancel', { p_id: b.getAttribute('data-cancel') }); reload();
    }; });
  }
  reload();
};

/* =====================================================================
   🔴🔴 2026-10-01 — 세 화면(연락처 · 통화 기록 · 나) 맨 위에 [MyPage] [로그아웃]
   전에는 로그인은 첫 화면에만, 로그아웃은 "나" 맨 아래에만 있어 찾기 어려웠습니다.
   ⚠ 공용 파일 한 곳에서 붙입니다 — 세 화면 파일은 고치지 않습니다(body.tabbed 인 화면).
   MyPage  지금 이용권 · 남은 날 · 저장 공간을 한눈에, [연장하기] · [저장 공간] 바로가기
   ===================================================================== */
AL.topBar = async function(){
  try {
    if (!document.body || document.getElementById('alTopBar')) return;
    /* 🔴 2026-10-04 — 주간/야간 · 한국어/영어 바꾸기를 주요 화면마다(첫 로그인 화면부터)
       ⚠ 통화 · 대화 · 걸기처럼 화면을 꽉 채우는 곳에는 넣지 않습니다(누르다 통화가 끊기지 않게). */
    var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var SKIP = ['alias_call.html', 'alias_chat.html', 'alias_phone.html', 'burum_t.html', 'burum_temp_chat.html'];
    /* 🔴 2026-10-19 — 대화 · 전화번호부 화면에도 [MyPage] [로그아웃] 만 작게(손님 요청: 아이디 여러 개 쓰는 분은 바꾸려면 로그아웃이 필요)
       ⚠ 주간/야간 · EN · 사용법은 이 두 화면에 넣지 않습니다(화면이 꽉 차 있음). */
    var ACCT_ONLY = ['alias_chat.html', 'alias_phone.html'];
    var acctOnly = ACCT_ONLY.indexOf(page) >= 0;
    if (SKIP.indexOf(page) >= 0 && !acctOnly) return;
    if (/^\/(up|dj|radio|fm)\//.test(location.pathname)) return;   /* 🌱 2026-12-25 · 🎵 12-28 DJ 위브도 중고폰 부활은 자기 화면(언어 16개)을 씁니다 */
    if (page.indexOf('nureum') === 0 || page.indexOf('wafa') === 0 || page === 'sos.html' || page === 'support.html') return;   // 🔴 2026-10-30 — 누름 화면은 따로 꾸밉니다 · 와파 화면도 따로
    var wrap = document.querySelector('.wrap') || document.querySelector('.phwrap') || document.body;
    var tabbed = document.body.classList.contains('tabbed');
    /* MyPage · 로그아웃을 붙일 화면: 아래 탭 화면 + 대화 · 전화번호부 · 부름번호 · 동시통보 */
    var wantAcct = tabbed || acctOnly || ['alias_number.html', 'burum_bcast.html'].indexOf(page) >= 0;
    var en = AL.lang === 'en';
    var bar = document.createElement('div');
    bar.id = 'alTopBar';
    bar.style.cssText = 'display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin:2px 0 6px;position:relative;z-index:5';
    var pill = 'appearance:none;-webkit-appearance:none;cursor:pointer;margin:0;width:auto;padding:7px 13px;border-radius:999px;' +
               'font-size:12.5px;font-weight:700;background:rgba(128,128,128,.12);color:inherit;border:1px solid rgba(128,128,128,.35);white-space:nowrap';
    var mk = function(text, fn){ var b = document.createElement('button'); b.type = 'button'; b.style.cssText = pill; b.textContent = text; b.addEventListener('click', fn); return b; };

    if (!acctOnly) {
    /* ☀️ / 🌙 — 지금 화면의 반대로 바꿉니다(설정의 "모드" 와 같은 곳에 저장) */
    var dark = document.documentElement.getAttribute('data-mode') !== 'light';
    /* 🔴 2026-10-21 흰색 · 하늘 대화창은 늘 흰 바탕이라 주간/야간 단추를 숨깁니다 */
    var fixedLight = ['white', 'sky'].indexOf(document.documentElement.getAttribute('data-color')) >= 0;
    if (!fixedLight) bar.appendChild(mk(dark ? (en ? '☀️ Day' : '☀️ 주간') : (en ? '🌙 Night' : '🌙 야간'), async function(){
      try {
        var t = AL.readThemeCache();
        t.mode = (document.documentElement.getAttribute('data-mode') === 'light') ? 'dark' : 'light';
        await AL.saveTheme(t);
      } catch (e) { console.warn('[topbar] 모양 저장 실패', e); }
      var old = document.getElementById('alTopBar'); if (old) old.remove();
      AL.topBar();   // 단추 글씨를 새 모드에 맞게
    }));

    /* EN / 한국어 — 바꾼 뒤 화면을 새로 읽어 모든 글씨를 바꿉니다 */
    bar.appendChild(mk(en ? '한국어' : 'EN', async function(){
      try { await AL.setLang(en ? 'kr' : 'en'); } catch (e) { console.warn('[topbar] 언어 저장 실패', e); }
      location.reload();
    }));

    /* 🔴 2026-11-01 — [📨 접속요청] 늘 보이는 단추. 받은 신청 · 보낸 요청을 한 판에서 바로 승인 · 접속
       (전에는 받은 요청이 있을 때만 [📨 요청 N] 이 나왔습니다) */
    if (tabbed) {
      var rb = mk(en ? '📨 Requests' : '📨 접속요청', function(){ AL.requestSheet(); });
      rb.id = 'alReqBtn';
      bar.appendChild(rb);
      AL.requestBadge();
    }

    /* 🔴 2026-10-05 — [❓ 사용법] 사용설명서(한국어 · 영어) */
    bar.appendChild(mk(en ? '❓ Guide' : '❓ 사용법', function(){
      location.href = AL.GUIDE_URL || 'wafa_guide.html';   /* 🔴 2026-12-31 DJ 위브 · 위브 라디오 로그인 화면은 각자 사용법(AL.GUIDE_URL) · 2026-12-08 와파 사용설명서 (예전엔 부름 설명서가 열렸음) */
    }));

    }   // !acctOnly

    /* 연락처 · 통화 기록 · 나 — MyPage · 로그인/로그아웃 (2026-10-01) · 2026-10-19 대화 · 전화번호부 · 부름번호 · 동시통보에도 */
    if (wantAcct) {
      var sess = null; try { sess = (await AL.sb.auth.getSession()).data.session; } catch (e) {}
      /* 지금 들어와 있는 아이디 — 아이디를 여러 개 쓰는 분이 헷갈리지 않게 */
      if (sess && sess.user && sess.user.email && !(typeof WFX !== 'undefined' || /wafa/.test(location.hostname))) {   // 🔴 2026-12-24 와파는 「로그인: 아이디」 를 머리에 두지 않음
        try {
          var nk = decodeURIComponent(String(sess.user.email).split('@')[0]);
          var tag = document.createElement('span');
          tag.style.cssText = 'align-self:center;font-size:12px;opacity:.7;margin-right:auto;max-width:40vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
          tag.textContent = (en ? 'Signed in: ' : '로그인: ') + nk;
          bar.insertBefore(tag, bar.firstChild);
        } catch (e) {}
      }
      /* 🔴 2026-12-07 와파: MyPage · 와파 홈 · 로그아웃은 아래 메뉴(요금 · 나 · 설정)에 있어 머리에서는 뺌 — 단추가 8개라 복잡했음 */
      var WFX = true;
      if (sess && !WFX) bar.appendChild(mk('👤 MyPage', function(){ AL.openMyPage(); }));
      /* 🔴 2026-11-01 — 누름으로 돌아가기 (누름만 쓰다가 부름에 온 분도 길을 잃지 않게) */
      if (sess && !WFX) bar.appendChild(mk(en ? '🏠 WAFA' : '🏠 와파 홈', function(){ location.href = 'wafa_start.html'; }));   // 와파: 누름 대신 와파 홈
      if (!sess) bar.appendChild(mk(sess ? (en ? 'Log out' : '로그아웃') : (en ? 'Log in' : '로그인'), function(){
        if (sess) { if (confirm(AL.t('outAsk'))) AL.signOut(); }
        else location.href = 'alias_auth.html?next=' + encodeURIComponent(page + location.search);
      }));
    }
    /* 🔴 2026-10-21 전화번호부: 계정 줄 위에 [‹ 연락처] (처음 화면으로) */
    if (page === 'alias_phone.html') {
      var back = document.createElement('div');
      back.style.cssText = 'display:flex;gap:8px;padding:6px 10px 0';
      var bk = mk(en ? '‹ Contacts' : '‹ 연락처', function(){ location.href = 'alias_contacts.html'; });
      bk.style.padding = '7px 16px'; bk.style.fontSize = '13.5px'; bk.style.fontWeight = '800';
      /* 🔴 2026-10-23 — 번호판(첫 화면)일 때는 오른쪽 위에 눈에 띄는 [앱 메인으로 ➜] (금색) */
      var dialMode = false;
      try {
        var md = new URLSearchParams(location.search).get('mode');
        dialMode = md === 'dial' || (md !== 'book' && localStorage.getItem('burum_first_screen') === 'dial');
      } catch (e) {}
      if (dialMode) {
        bk.textContent = en ? 'Go to app main ➜' : '앱 메인으로 ➜';
        bk.style.cssText += ';padding:7px 15px;font-size:14px;font-weight:900;border-radius:999px;' +   // 2026-11-23 조금 작게(번호판 한 화면에)
          'background:linear-gradient(180deg,#F0D27A,#C9A23F);color:#2A1F05;border:1px solid #F5DE95;box-shadow:0 4px 12px rgba(201,162,63,.35)';
        back.style.justifyContent = 'flex-end';
        back.style.padding = '2px 10px 0';
      }
      back.appendChild(bk);
      wrap.insertBefore(back, wrap.firstChild);
      wrap.insertBefore(bar, back.nextSibling);
      bar.style.margin = '0 0 4px'; bar.style.padding = '4px 10px 0'; bar.style.flexWrap = 'nowrap'; bar.style.gap = '6px';
      Array.prototype.forEach.call(bar.querySelectorAll('button'), function(b){ b.style.padding = '5px 10px'; b.style.fontSize = '12px'; });
      var tg0 = bar.querySelector('span'); if (tg0) tg0.style.maxWidth = '34vw';
      return;
    }
    if (acctOnly) {
      bar.style.margin = '0 0 4px'; bar.style.padding = '4px 10px 0'; bar.style.flexWrap = 'nowrap'; bar.style.gap = '6px';
      Array.prototype.forEach.call(bar.querySelectorAll('button'), function(b){ b.style.padding = '5px 10px'; b.style.fontSize = '12px'; });
      var tg = bar.querySelector('span'); if (tg) tg.style.maxWidth = '34vw';
      var ct = document.querySelector('.chat-top');
      if (ct && ct.parentNode) { ct.parentNode.insertBefore(bar, ct.nextSibling); return; }
    }
    wrap.insertBefore(bar, wrap.firstChild);
  } catch (e) { console.warn('[topbar]', e); }
};

AL.openMyPage = async function(){
  var en = AL.lang === 'en';
  var old = document.getElementById('alMyBg'); if (old) old.remove();
  var bg = document.createElement('div'); bg.id = 'alMyBg';
  bg.style.cssText = 'position:fixed;inset:0;z-index:9990;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center';
  var box = document.createElement('div');
  box.style.cssText = 'width:100%;max-width:520px;background:#1B2430;color:#DDE5F0;border-radius:18px 18px 0 0;' +
    'padding:20px 18px calc(20px + env(safe-area-inset-bottom,0px));max-height:85vh;overflow:auto;font-size:14.5px;line-height:1.6';
  box.innerHTML = '<div style="font-size:18px;font-weight:800;margin-bottom:12px">👤 MyPage</div>' +
    '<div id="alMyBody" style="opacity:.8">' + (en ? 'Loading…' : '불러오는 중…') + '</div>';
  bg.appendChild(box); document.body.appendChild(bg);
  bg.addEventListener('click', function(e){ if (e.target === bg) bg.remove(); });

  var card = function(title, line, sub, href, label, hot){
    return '<div style="background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:14px;margin-bottom:10px">' +
      '<div style="font-size:12.5px;opacity:.7;margin-bottom:4px">' + AL.esc(title) + '</div>' +
      '<div style="font-size:16px;font-weight:800">' + AL.esc(line) + '</div>' +
      (sub ? '<div style="font-size:12.5px;opacity:.75;margin-top:3px">' + AL.esc(sub) + '</div>' : '') +
      '<a href="' + href + '" style="display:inline-block;margin-top:10px;padding:9px 16px;border-radius:999px;text-decoration:none;' +
        'font-size:13.5px;font-weight:800;background:' + (hot ? '#2F9E6B' : 'rgba(143,227,176,.2)') + ';color:' + (hot ? '#fff' : '#8FE3B0') + ';' +
        'border:1px solid rgba(143,227,176,.45)">' + AL.esc(label) + '</a></div>';
  };
  var html = '';
  try {
    var p = await AL.myPlan(true);
    var d = AL.planDaysLeft(p);
    if (p.state === 'paid') {
      html += card(en ? 'My plan' : '내 이용권', (en ? 'Plan · ' : '이용권 · ') + d + (en ? ' days left' : '일 남음'),
                   (en ? 'Until ' : '') + AL.fmtDate(p.until) + (en ? '' : '까지'), 'alias_buy.html', en ? 'Extend ›' : '연장하기 ›', d <= 14);
    } else if (p.state === 'trial') {
      html += card(en ? 'My plan' : '내 이용권', (en ? 'Free trial · ' : '무료 체험 · ') + d + (en ? ' days left' : '일 남음'),
                   p.bonus_ready ? AL.t('plBonus') : '', 'alias_buy.html', en ? 'Buy a plan ›' : '이용권 사기 ›', true);
    } else {
      html += card(en ? 'My plan' : '내 이용권', en ? 'No active plan' : '이용권이 끝났습니다',
                   en ? 'Receiving and reading still work.' : '받기 · 읽기는 그대로 됩니다.', 'alias_buy.html', en ? 'Buy a plan ›' : '이용권 사기 ›', true);
    }
  } catch (e) { html += '<div style="opacity:.7;margin-bottom:10px">' + (en ? 'Could not read your plan.' : '이용권을 읽지 못했습니다.') + '</div>'; }
  try {
    var s = await AL.storageStatus();
    var used = Number(s.used || 0), cap = Number(s.cap || 0);
    var pct = cap > 0 ? Math.min(100, Math.round(used / cap * 100)) : 0;
    html += card(en ? 'Storage' : '저장 공간', AL.fmtBytes(used) + ' / ' + AL.fmtBytes(cap) + ' (' + pct + '%)',
                 used > cap && s.delete_after ? AL.t('sgOver', { over: AL.fmtBytes(used - cap), when: AL.fmtDate(s.delete_after) }) : '',
                 'alias_storage.html', en ? 'Add storage ›' : '용량 늘리기 ›', pct >= 90);
  } catch (e) {}
  html += '<a href="alias_me.html" style="display:block;text-align:center;margin-top:6px;color:#8FE3B0;font-size:13.5px">' +
          (en ? 'More settings on the Me screen ›' : '이름 · 모양 · 알림 설정은 "나" 화면에서 ›') + '</a>' +
          '<button type="button" id="alMyClose" style="display:block;width:100%;margin-top:12px;padding:12px;border-radius:12px;' +
          'background:none;border:1px solid rgba(255,255,255,.18);color:inherit;font-size:14px;cursor:pointer">' + (en ? 'Close' : '닫기') + '</button>';
  var body = document.getElementById('alMyBody');
  if (body) { body.style.opacity = '1'; body.innerHTML = html; }
  var c = document.getElementById('alMyClose'); if (c) c.addEventListener('click', function(){ bg.remove(); });
};
if (document.readyState === 'complete') setTimeout(AL.topBar, 0);
else window.addEventListener('load', function(){ setTimeout(AL.topBar, 0); });

AL.inviteUrl = function(code){
  var base = location.href.replace(/[^/]*$/, '');
  return base + 'alias_join.html?c=' + encodeURIComponent(code);
};


/* =====================================================================
   기기 등록 (FCM) — 2026-09-08 신설
   3단계: 안드로이드 잠금화면에서 전화를 받기 위한 준비입니다.

   하는 일은 하나입니다.
     앱에서 열렸으면 → Firebase 에 기기 번호를 달라고 해서 devices 표에 담습니다.
     브라우저에서 열렸으면 → 아무것도 안 하고 조용히 넘어갑니다.

   ⚠ 브라우저에서도 절대 오류가 나면 안 됩니다. PC 로 쓰는 분이 있습니다.
     그래서 모든 단계를 try 로 감싸고, 실패해도 화면은 그대로 돕니다.

   ⚠ 안드로이드 13부터는 알림도 마이크처럼 허락을 받아야 합니다.
     안 받으면 아무 소리 없이 푸시가 안 옵니다. 그래서 먼저 물어봅니다.
------------------------------------------------------------------ */

/* 지금 앱 안인가, 브라우저인가 */
AL.isNativeApp = function(){
  try {
    return !!(window.Capacitor &&
              typeof window.Capacitor.isNativePlatform === 'function' &&
              window.Capacitor.isNativePlatform());
  } catch (e) { return false; }
};

AL.pushPlatform = function(){
  try {
    var p = window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform();
    return p || 'web';
  } catch (e) { return 'web'; }
};

/* 같은 기기를 두 번 담지 않게, 이 기기가 쓰는 devices 줄의 id 를 적어둡니다. */
AL.DEVICE_ID_KEY = 'alias_device_row_id';

/* Firebase 가 준 기기 번호를 devices 표에 담습니다.
   ⚠ 기기 번호는 앱을 지웠다 깔거나 한참 안 쓰면 바뀝니다.
     그래서 켤 때마다 저장합니다. 같은 줄을 고쳐 쓰므로 쌓이지 않습니다. */
/* 🔴 2026-09-15 — 마지막 실패 이유를 적어둡니다.
   콘솔에만 남기면 USB 를 꽂아야 알 수 있습니다. 화면에 보여주려면
   어딘가에 남겨야 합니다(함정 76·89). */
AL._pushErr = '';

AL.savePushToken = async function(token, platform){
  if (!token) { AL._pushErr = '기기 번호가 비어 있습니다'; return false; }
  try {
    var sess = await AL.sb.auth.getSession();
    if (!sess.data.session) return false;

    /* 🔴🔴 2026-09-15 — claim_device() 하나로 끝냅니다.

       왜 서버 함수로 옮겼나
         기기 번호는 **계정이 아니라 폰에 붙습니다.** 폰 하나로 계정을
         바꾸면, 그 번호는 옛 계정 줄에 물려 있습니다. 새 계정으로
         같은 번호를 넣으려 하면 표가 거절합니다.

           duplicate key value violates unique constraint
           "devices_push_token_uq"

         그러면 **새 계정은 영영 전화를 못 받습니다.** 조용히요.
         2026-09-15 에 실제로 났습니다.

         남의 줄을 고치는 일이라 손님 권한으로는 못 합니다. 정책이
         "내 줄만" 으로 막고 있고, 그게 맞습니다. 그래서 서버 함수가
         대신 합니다(security definer).

       함수가 하는 일
         그 번호를 가진 줄이 있으면 → 주인을 나로 바꿉니다
         없으면                    → 새로 만듭니다

       ⚠ 옛 주인은 더 이상 그 폰을 안 씁니다. 가져오는 것이 맞습니다.
       ⚠ 이 함수 하나로 "찾기 · 고치기 · 넣기" 가 다 됩니다. 화면에서
         여러 갈래로 나누면 그 사이에 또 구멍이 생깁니다. */
    var res = await AL.sb.rpc('claim_device', {
      p_token: token,
      p_platform: platform || 'web',
    });
    if (res.error) {
      /* 🔴 2026-09-15 — 어느 코드가 도는지 구별되게 표를 붙입니다.
         옛 판과 새 판의 오류 문구가 똑같아서, 파일이 안 올라간 건지
         함수가 실패한 건지 알 수가 없었습니다. */
      AL._pushErr = '[claim] 기기 줄 저장 실패: ' +
        (res.error.message || res.error.code || '알 수 없음');
      console.error('[push] 🔴', AL._pushErr);
      return false;
    }

    AL._pushErr = '';
    try { localStorage.setItem(AL.DEVICE_ID_KEY, res.data); } catch (e) {}
    /* 🔴 2026-11-22 — 새 앱이면(알림에서 바로 답장 qr1) 서버에 적어 둡니다. 그 폰에만 위에 뜨는 답장 알림이 갑니다 */
    try {
      if (window.AliasNative && typeof AliasNative.caps === 'function') {
        var caps = String(AliasNative.caps() || '');
        if (caps) await AL.sb.rpc('set_device_caps', { p_token: token, p_caps: caps });
      }
    } catch (e) {}
    console.log('[push] 기기 줄을 저장했습니다');

    /* 🔴🔴 2026-09-16 — 계정이 바뀌었으면 한 번만 알려드립니다.

       기기 번호는 폰에 붙습니다. 계정을 바꾸면 전화도 따라옵니다.
       그러면 **옛 계정은 이 폰으로 전화를 못 받습니다.**

       ⚠ 이걸 안 알리면 손님은 옛 계정의 전화가 안 오는 줄도 모릅니다.
       ⚠ 같은 계정으로 다시 열 때마다 뜨면 귀찮습니다. 바뀔 때만 한 번. */
    try {
      var lastKey = 'alias_last_push_account';
      var last = localStorage.getItem(lastKey);
      var nowId = sess.data.session.user.id;
      if (last && last !== nowId) {
        var who = '';
        try {
          var me = await AL.sb.from('personas')
            .select('display_name').eq('is_default', true).maybeSingle();
          /* 기본 별칭이 있으면 그걸 쓰고, 없으면 아이디를 씁니다.
             ⚠ 이 앱은 아이디를 이메일 모양으로 바꿔 저장합니다.
               앞부분만 떼어내면 손님이 아는 이름이 됩니다. */
          var mail = (sess.data.session.user.email || '');
          who = (me.data && me.data.display_name) || mail.split('@')[0] || '';
        } catch (e) {}
        setTimeout(function(){ alert(AL.t('pshTook', { who: who })); }, 600);
      }
      localStorage.setItem(lastKey, nowId);
    } catch (e) {}

    /* 옛 줄 치우기는 그대로 둡니다. 30일 넘게 안 쓴 것과, 이 계정에
       너무 많이 쌓인 것을 정리합니다. 실패해도 그냥 넘어갑니다. */
    try { await AL.sweepDevices(); } catch (e) {}
    return true;

  } catch (e) {
    AL._pushErr = '기기 줄 저장 실패: ' + (e.message || String(e));
    console.error('[push] 🔴', AL._pushErr);
    return false;
  }
};

/* 🔴 2026-09-15 — 옛 줄 치우기를 따로 뺐습니다.
   ⚠ 실패해도 통화에는 지장이 없습니다. 조용히 넘어갑니다.
   ⚠ DELETE 정책과 권한이 있어야 실제로 지워집니다. 없으면 아무 일도
     안 일어나는데, 오류도 안 납니다(함정 ⑦). */
AL.sweepDevices = async function(){
  try {
    var sess = await AL.sb.auth.getSession();
    if (!sess.data.session) return;
    var uid = sess.data.session.user.id;

    /* ① 30일 넘게 안 쓴 줄 */
    var old = new Date(Date.now() - 30 * 86400000).toISOString();
    await AL.sb.from('devices').delete()
      .eq('account_id', uid).lt('last_seen_at', old);

    /* ② 그래도 많으면 최근 다섯 줄만 남깁니다.
       폰을 다섯 대 넘게 쓰는 분은 거의 없습니다. */
    var mine = await AL.sb.from('devices')
      .select('id').eq('account_id', uid).order('last_seen_at', { ascending: false });
    var rows = mine.data || [];
    if (rows.length > 5) {
      var doomed = rows.slice(5).map(function(r){ return r.id; });
      await AL.sb.from('devices').delete().in('id', doomed);
    }
  } catch (e) { /* 못 치워도 통화는 됩니다 */ }
};

/* =====================================================================
   🔴🔴 2026-09-22 신설 — 알림을 묻기 전에 왜 필요한지 먼저 말합니다

   무엇이 문제였나
     앱을 깔면 안드로이드가 "알림을 허용하시겠습니까?" 창을 띄웁니다.
     그런데 그 창은 **딱 한 번만 뜨고, 거절하면 다시 안 뜹니다.**
     아무 설명 없이 뜨면 손님은 습관처럼 거절합니다. 그러면 전화 앱인데
     **전화벨이 안 울립니다.**

   ⚠ 앱이 알림을 마음대로 켤 수는 없습니다. 안드로이드가 막습니다.
     할 수 있는 것은 **묻기 전에 이유를 설명하는 것**뿐입니다.

   ⚠ [나중에] 를 누르시면 안드로이드 창을 아예 안 띄웁니다.
     한 번뿐인 기회를 거절로 써버리면 안 되니까요. 그다음부터는
     연락처 화면의 빨간 띠가 알려드립니다.

   ⚠ 이미 거절하신 분께는 안드로이드가 창을 안 띄웁니다. 그때는
     설정 화면으로 데려다 드립니다.
   ===================================================================== */
AL.explainNotify = function(already){
  return new Promise(function(resolve){
    var bg = document.createElement('div');
    var box = document.createElement('div');
    bg.style.cssText = 'position:fixed;inset:0;z-index:98;background:rgba(0,0,0,.72)';
    box.style.cssText =
      'position:fixed;z-index:99;left:50%;top:50%;transform:translate(-50%,-50%);' +
      'width:min(400px,90vw);padding:24px;border-radius:18px;' +
      'background:#1B2430;color:#DDE5F0;border:1px solid rgba(255,255,255,.14);' +
      'box-shadow:0 18px 44px rgba(0,0,0,.6);' +
      'font-family:inherit;line-height:1.75;word-break:keep-all';

    box.innerHTML =
      '<div style="font-size:19px;font-weight:800;margin:0 0 14px">' +
        AL.esc(AL.t('nfTitle')) + '</div>' +
      '<p style="margin:0 0 12px;font-size:14.5px">' +
        AL.esc(AL.t('nfBody')).replace(/\n/g, '<br>') + '</p>' +
      '<ul style="margin:0 0 20px;padding-left:19px;font-size:13.5px;opacity:.8">' +
        '<li>' + AL.esc(AL.t('nfPoint1')) + '</li>' +
        '<li>' + AL.esc(AL.t('nfPoint2')) + '</li>' +
      '</ul>' +
      '<button id="nfGo" style="width:100%;padding:16px 0;border-radius:14px;' +
        'cursor:pointer;font-size:15.5px;font-weight:800;font-family:inherit;' +
        'background:#16A34A!important;color:#fff!important;-webkit-text-fill-color:#fff;' +   /* 🔴 2026-11-24 글씨가 안 보여 진한 초록 + 흰 글씨 */
        'border:0;box-shadow:0 4px 14px rgba(22,163,74,.4)">' +
        AL.esc(AL.t(already ? 'nfOpen' : 'nfGo')) + '</button>' +
      '<button id="nfLater" style="width:100%;margin-top:9px;padding:13px 0;' +
        'border-radius:13px;cursor:pointer;font-size:14px;font-family:inherit;' +
        'background:transparent;color:#94A3B8;border:0">' +
        AL.esc(AL.t('nfLater')) + '</button>';

    document.body.appendChild(bg);
    document.body.appendChild(box);

    function close(v){ bg.remove(); box.remove(); resolve(v); }
    box.querySelector('#nfGo').addEventListener('click', function(){ close('go'); });
    box.querySelector('#nfLater').addEventListener('click', function(){ close('later'); });
    /* ⚠ 바깥을 눌러도 닫히게 하지 않습니다. 실수로 닫고 지나가면
       전화를 못 받는 채로 쓰게 됩니다. */
  });
};

/* 앱이 켜질 때 한 번 부릅니다. 브라우저면 아무 일도 안 합니다. */
AL.registerPush = async function(){
  if (!AL.isNativeApp()) return false;

  var PN = null;
  try {
    PN = window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications;
  } catch (e) {}
  if (!PN) {
    AL._pushErr = '푸시 플러그인이 없습니다 (APK 를 다시 만들어야 할 수 있습니다)';
    console.warn('[push] 🔴', AL._pushErr);
    return false;
  }

  try {
    /* 알림을 받아도 되는지 먼저 묻습니다. */
    var perm = await PN.checkPermissions();

    if (perm.receive !== 'granted') {
      /* 🔴 2026-09-22 — 안드로이드 창을 띄우기 전에 왜 필요한지 설명합니다.
         ⚠ 그 창은 한 번뿐입니다. 설명 없이 띄우면 습관처럼 거절합니다. */
      var already = (perm.receive === 'denied');
      var said = await AL.explainNotify(already);

      if (said !== 'go') {
        AL._pushErr = '손님이 나중에 하기로 했습니다';
        return false;      // 빨간 띠가 이어서 알려드립니다
      }

      if (already) {
        /* 이미 거절하신 분께는 안드로이드가 창을 안 띄웁니다.
           설정 화면으로 데려다 드립니다. */
        try {
          if (window.AliasNative &&
              typeof AliasNative.openNotificationSettings === 'function') {
            AliasNative.openNotificationSettings();
          }
        } catch (e2) {}
        AL._pushErr = '알림이 꺼져 있습니다. 설정에서 켜주세요.';
        return false;
      }

      perm = await PN.requestPermissions();
    }
    if (perm.receive !== 'granted') {
      AL._pushErr = '알림 권한이 거부되었습니다 (' + String(perm.receive) + ')';
      console.warn('[push] 🔴', AL._pushErr);
      return false;
    }

    /* 번호를 받으면 registration 이 불립니다. 실패하면 registrationError 입니다.
       ⚠ 듣는 귀를 먼저 달고 register() 를 불러야 합니다.
         순서가 바뀌면 번호가 와도 못 받습니다. */
    PN.addListener('registration', function(t){
      var tok = t && (t.value || t.token);
      console.log('[push] 기기 번호를 받았습니다 (' + String(tok).slice(0, 12) + '…)');
      AL._pushErr = '';
      AL.savePushToken(tok, AL.pushPlatform());
    });

    PN.addListener('registrationError', function(err){
      /* 🔴 2026-09-15 — 구글이 번호를 안 준 이유를 남깁니다.
         google-services.json 이 안 맞거나, 구글 서비스가 없는 폰이면
         여기로 옵니다. */
      AL._pushErr = 'Firebase 가 번호를 안 줍니다: ' +
        String((err && (err.error || err.message)) || JSON.stringify(err)).slice(0, 160);
      console.error('[push] 🔴', AL._pushErr);
    });

    /* 앱이 켜져 있을 때 알림이 오면 여기로 옵니다. */
    PN.addListener('pushNotificationReceived', function(n){
      console.log('[push] 알림이 왔습니다', n);
      try { AL.alertNew && AL.alertNew(); } catch (e) {}
      /* 🔴 2026-11-14 앱을 보고 있을 때 긴급(보호자 쪽)이 오면 곧바로 긴급 화면으로 */
      try {
        var nd = (n && n.data) || {};
        if (nd.kind === 'sos_sos' && nd.event_id && location.search.indexOf(nd.event_id) < 0) location.href = 'sos.html?e=' + encodeURIComponent(nd.event_id);
        /* 🛡 2026-11-15 보호자: 가족 확인 요청이 오면 바로 그 화면으로 */
        if (nd.kind === 'care_verify' && nd.event_id && location.search.indexOf(nd.event_id) < 0) location.href = 'sos.html?c=' + encodeURIComponent(nd.event_id);
      } catch (e) {}
    });

    /* 잠금화면의 알림을 눌러서 들어온 경우입니다.
       ⚠ 여기가 3단계의 핵심입니다. 알림을 누르면 통화 화면으로 갑니다. */
    PN.addListener('pushNotificationActionPerformed', function(a){
      try {
        var d = (a && a.notification && a.notification.data) || {};
        /* 🔴 2026-10-07 — 아이디 연결 요청 알림 → 받은 요청 화면 */
        if (d.kind === 'request') { location.href = 'alias_requests.html'; return; }
        /* 🔴 2026-11-14 안심 긴급 알림 → 그 긴급 화면 */
        if (String(d.kind || '').indexOf('sos_') === 0 && d.event_id) { location.href = 'sos.html?e=' + encodeURIComponent(d.event_id); return; }
        /* 🛡 2026-11-15 가족 확인 · 무소식 알림 → 그 건 화면 */
        if (String(d.kind || '').indexOf('care_') === 0 && d.event_id) { location.href = 'sos.html?c=' + encodeURIComponent(d.event_id); return; }
        /* 🔴 2026-11-15 고객센터 답장 알림 → 그 문의 */
        if (d.kind === 'support' && d.ticket) { location.href = 'support.html?t=' + encodeURIComponent(d.ticket) + (d.app === 'nureum' ? '&app=nureum' : ''); return; }
        if (!d.link_id) return;

        /* 🔴 2026-09-09: 알림 종류에 따라 갈 곳이 다릅니다.
             gcall    여럿이 하는 통화 → 방으로 들어갑니다
             call     1:1 전화        → 받는 화면으로 갑니다
             missed   부재중          → 통화 화면으로 가면 안 됩니다.
                                        이미 끝난 전화라 대화로 보냅니다.
           ⚠ kind 를 먼저 봐야 합니다. call_id 만 보고 갈라면
             부재중 알림을 눌렀을 때도 통화 화면으로 갑니다. */
        if (d.kind === 'gcall') {
          location.href = 'alias_gcall.html?link=' + encodeURIComponent(d.link_id) +
            '&type=' + encodeURIComponent(d.call_type || 'voice');

        } else if (d.kind === 'call' && d.call_id) {
          /* 🔴 2026-09-10 — 자바(MainActivity.openCallIfAsked)도 똑같은 일을 합니다.
             둘이 겹치면 이미 들어간 통화화면에서 도로 튕겨나갑니다.
             그 통화의 화면에 이미 있으면 아무 것도 하지 않습니다. */
          if (location.pathname.indexOf('alias_call.html') >= 0 &&
              location.search.indexOf('call=' + d.call_id) >= 0) {
            console.log('[push] 이미 그 통화 화면입니다. 그냥 둡니다.');
            return;
          }
          location.href = 'alias_call.html?call=' + encodeURIComponent(d.call_id) +
            '&token=' + encodeURIComponent(d.session_token || '') +
            '&link=' + encodeURIComponent(d.link_id) +
            '&type=' + encodeURIComponent(d.call_type || 'voice') +
            '&once=' + encodeURIComponent(d.call_id);

        } else {
          location.href = 'alias_chat.html?link=' + encodeURIComponent(d.link_id);
        }
      } catch (e) { console.error('[push] 알림 누름 처리 실패', e); }
    });

    await PN.register();
    return true;

  } catch (e) {
    console.warn('[push] 준비 실패 — 앱은 그대로 씁니다', e);
    return false;
  }
};


/* =====================================================================
   🔴🔴 2026-10-07 — "번호가 드러나지 않게 전하는 방법" 안내
   초대 링크 · 임시연락처 링크를 보내는 화면에 붙습니다.
   ⚠ 카톡 · 문자로 모르는 사람에게 처음 보내면 내 번호 · 프로필이 드러날 수 있습니다.
   ===================================================================== */
AL.safeShareTip = function(anchor){
  try {
    if (!anchor || !anchor.parentNode || document.getElementById('alSafeTip')) return;
    var en = AL.lang === 'en';
    var box = document.createElement('div');
    box.id = 'alSafeTip';
    box.style.cssText = 'margin:12px 0;padding:12px 14px;border-radius:12px;font-size:13px;line-height:1.75;' +
      'background:rgba(242,201,76,.10);border:1px solid rgba(242,201,76,.32);word-break:keep-all';
    box.innerHTML = en
      ? '<b>🔒 Share without revealing your number</b><br>' +
        '· <b>Text messages</b> show your phone number, and <b>KakaoTalk</b> shows your profile to people who aren\'t friends yet.<br>' +
        '· Safer: paste the link into a <b>marketplace chat</b> (e.g. Danggeun) or a listing, <b>show the QR</b> in person, or <b>print it</b>.<br>' +
        '· If they already use Burum: <a href="alias_requests.html" style="color:inherit;font-weight:800">📨 send a request by ID ›</a>'
      : '<b>🔒 번호가 드러나지 않게 전하는 방법</b><br>' +
        '· <b>문자</b>로 보내면 내 전화번호가 찍히고, <b>카톡</b>은 친구가 아닌 분에게 내 프로필이 보입니다.<br>' +
        '· 더 안전한 길: <b>당근 · 번개장터 같은 거래 채팅</b>이나 게시글에 링크 붙이기, 마주 보고 <b>QR 보여주기</b>, <b>인쇄해서 건네기</b><br>' +
        '· 상대도 부름을 쓴다면: <a href="alias_requests.html" style="color:inherit;font-weight:800">📨 아이디로 연결 요청 보내기 ›</a>';
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
  } catch (e) {}
};
(function(){
  function go(){
    var page = (location.pathname.split('/').pop() || '').toLowerCase();
    if (page === 'alias_invite.html') AL.safeShareTip(document.querySelector('[data-t="invShareNote"]'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

/* =====================================================================
   🔴 2026-10-08 — 영어 보충 (English patch)
   영어로 볼 때 화면에 남은 한글(번역표를 안 거친 글 · 나중에 뜨는 창 ·
   알림창)을 영어로 바꿉니다. 한국어로 돌아가면 원래 글로 되돌립니다.
   ⚠ 대화 내용(말풍선)은 건드리지 않습니다.
   ⚠ 새 문구는 AL.EN_PATCH 에 '한글': 'English' 한 줄을 더하면 됩니다.
   ===================================================================== */
AL.EN_PATCH = {
  '위브앱솔루션 · 대표 이미화 · 사업자등록번호 206-08-71754': 'Weave App Solution · CEO Mihwa Lee · Business Reg. No. 206-08-71754',
  '통신판매업신고 2022-수원권선-1701': 'Mail-order Business Reg. 2022-Suwon Gwonseon-1701',
  '경기도 수원시 권선구 수성로47 10동 501호': '501, Bldg. 10, 47 Suseong-ro, Gwonseon-gu, Suwon-si, Gyeonggi-do, Korea',
  '이용약관': 'Terms of Service', '개인정보처리방침': 'Privacy Policy', '취소·환불 규정': 'Cancellation & Refund Policy',
  '사용설명서': 'User guide',
  '⚠ 부름은 보이스피싱을 배척합니다.': '⚠ Burum rejects voice phishing.',
  '⚠ 와파는 보이스피싱을 배척합니다.': '⚠ WAFA rejects voice phishing.',
  '⚠ 와파는 상대방 동의 없는 일방적인 녹음 · 녹화가 불가능합니다.': '⚠ WAFA cannot record audio or video without the other person\'s consent.',
  '부름을 이용하는 국가기관 · 금융기관은 없습니다.': 'No government agency or financial institution uses Burum.',
  '⚠ 부름은 상대방 동의 없는 일방적인 녹음 · 녹화가 불가능합니다.': '⚠ Burum cannot record audio or video without the other person\'s consent.',
  '‹ 연락처': '‹ Contacts', '닫기': 'Close', '뒤로': 'Back', '보내기': 'Send', '메시지': 'Message', '상대': 'Other person',
  /* 통화 중 상태 */
  '길 찾는 중': 'Finding a route', '길 맞춰보는 중': 'Connecting…', '연결됨': 'Connected',
  '끊겼습니다 · 다시 붙는 중': 'Disconnected · reconnecting', '길을 못 찾았습니다': 'Could not connect',
  '🔴 중계 못 받음': '🔴 No relay',
  /* 오류 */
  '로그인이 풀렸습니다': 'You were signed out', '설정을 저장하지 못했습니다': 'Could not save settings',
  '불러오는 중…': 'Loading…', '불러오는 중...': 'Loading…',
};
(function(){
  if (AL._enPatch) return; AL._enPatch = true;
  var H = /[가-힣]/;
  function isEN(){ return AL.lang === 'en'; }
  function tr(s){
    if (!s || !H.test(s)) return null;
    var t = s.replace(/\s+/g, ' ').trim();
    if (Object.prototype.hasOwnProperty.call(AL.EN_PATCH, t)) {
      return s.match(/^\s*/)[0] + AL.EN_PATCH[t] + s.match(/\s*$/)[0];
    }
    var m;
    if ((m = t.match(/^저장 실패: (.*)$/))) return 'Save failed: ' + m[1];
    if ((m = t.match(/^끊기: (.*)$/))) return 'Disconnected: ' + m[1];
    return null;
  }
  var touched = [], ATTRS = ['placeholder', 'title', 'aria-label'], obs = null, on = false;
  function skip(p){
    return !p || /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(p.nodeName) || p.isContentEditable ||
           (p.closest && p.closest('.bub, .msg, #body .sysline, .quote'));
  }
  function doText(n){
    if (n.__en || skip(n.parentNode)) return;
    var e = tr(n.nodeValue);
    if (e != null) { touched.push([n, 'text', n.nodeValue]); n.__en = true; n.nodeValue = e; }
  }
  function doEl(el){
    if (!el.getAttribute) return;
    ATTRS.forEach(function(a){
      var v = el.getAttribute(a); if (!v) return;
      var e = tr(v); if (e != null) { touched.push([el, a, v]); el.setAttribute(a, e); }
    });
  }
  function walk(root){
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  function start(){
    if (on || !document.body) return; on = true;
    walk(document.body);
    obs = new MutationObserver(function(muts){
      muts.forEach(function(m){
        if (m.type === 'characterData') { m.target.__en = false; doText(m.target); return; }
        if (m.type === 'attributes') { doEl(m.target); return; }
        m.addedNodes.forEach(walk);
      });
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function stop(){
    if (!on) return; on = false;
    if (obs) obs.disconnect();
    for (var i = touched.length - 1; i >= 0; i--) {
      var t = touched[i];
      try { if (t[1] === 'text') { if (t[0].__en) { t[0].nodeValue = t[2]; t[0].__en = false; } } else t[0].setAttribute(t[1], t[2]); } catch (e) {}
    }
    touched = [];
  }
  function sync(){ if (isEN()) start(); else stop(); }
  var _alert = window.alert, _confirm = window.confirm;
  function trMsg(s){
    if (!isEN() || typeof s !== 'string') return s;
    return s.split('\n').map(function(l){ var e = tr(l); return e == null ? l : e; }).join('\n');
  }
  window.alert = function(s){ return _alert.call(window, trMsg(s)); };
  window.confirm = function(s){ return _confirm.call(window, trMsg(s)); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(sync, 0); });
  else setTimeout(sync, 0);
  document.addEventListener('click', function(){ setTimeout(sync, 80); }, true);
  AL.enPatchSync = sync;
})();

/* 🔴 2026-10-29 유치대리점: 어느 화면에서든 ?ref= 링크를 기억하고, 로그인되어 있으면 조용히 연결합니다(burum_partner_ref.js). */
(function(){
  try {
    if (document.querySelector('script[src*="burum_partner_ref.js"]')) return;
    var s = document.createElement('script'); s.src = 'burum_partner_ref.js?v=20261029'; s.defer = true;
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();

/* 🛡 2026-11-15 무소식 알림 — 앱을 쓰면 10분에 한 번 「썼어요」를 서버에 적습니다.
   무소식 알림을 켠 사람만 적히고(care_ping 이 검사), 끈 사람은 6시간 동안 묻지도 않습니다.
   보호자에게 이미 「조용해요」 알림이 갔었다면 「다시 쓰셨어요」 알림을 보냅니다. */
(function(){
  function ping(){
    try {
      if (!window.AL || !AL.sb) return;
      var next = Number(localStorage.getItem('care_ping_next') || 0);
      if (Date.now() < next) return;
      AL.sb.auth.getSession().then(function(s){
        if (!s || !s.data || !s.data.session) return;
        localStorage.setItem('care_ping_next', String(Date.now() + 10 * 60e3));
        AL.sb.rpc('care_ping', { p_kind: 'app' }).then(function(r){
          var d = r && r.data;
          if (r && r.error) { localStorage.setItem('care_ping_next', String(Date.now() + 6 * 3600e3)); return; }
          if (d && d.on === false) localStorage.setItem('care_ping_next', String(Date.now() + 6 * 3600e3));
          if (d && d.alerted && d.resolved && AL.callFn) AL.callFn('care-alert', { eventId: d.resolved, kind: 'nosign_ok' }).catch(function(){});
        });
      });
    } catch (e) {}
  }
  setTimeout(ping, 4000);
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') setTimeout(ping, 1500); });
})();


/* =====================================================================
   와파 WAFA (2026-11-19) — 부름 화면을 와파 안에서 쓸 때 바꾸는 것
   · MyPage(부름 이용권) 대신 와파 요금 · 사용량 화면으로
   · 부름 이용권 사기(alias_buy.html)로 가는 길은 와파 요금 화면으로
   ===================================================================== */
AL.openMyPage = function(){ location.href = 'wafa_plan.html'; };
(function(){
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/^alias_buy\.html/.test(h) || /^alias_storage\.html/.test(h)) { e.preventDefault(); location.href = 'wafa_plan.html'; }
    else if (/^nureum\.html/.test(h)) { e.preventDefault(); location.href = 'wafa_start.html'; }
  }, true);
})();


/* 🔴 2026-12-07 와파 — 부름 화면의 아래 탭(연락처 · 통화기록 · 나)을 와파 공통 메뉴 5칸으로(어느 화면에서나 같게).
   부름 「나」(별칭 만들기)는 와파 「나 · 설정」 화면의 「별칭 · 내 이름」 타일로 갑니다. 안 읽은 수 표시는 그대로(id="tabContacts" · .tbt). */
(function(){
  function go(){
    var nav = document.querySelector('nav.tabbar'); if (!nav || nav.dataset.wf) return;
    nav.dataset.wf = '1';
    var page = location.pathname.split('/').pop() || '';
    var EN = AL.lang === 'en', dialHome = true; try { dialHome = localStorage.getItem('wafa_home_mode') !== 'classic'; } catch (e) {}   /* 🔴 2026-12-14 기본은 다이얼 첫 화면 */
    var cur = page === 'alias_contacts.html' ? 1 : -1;
    var L = [[dialHome ? 'wafa_home_dial.html' : 'wafa_dial.html', '📞', EN ? 'Phone' : '전화'], ['alias_contacts.html', '👤', EN ? 'Contacts' : '연락처'],
             ['wafa_usage.html', '📊', EN ? 'Usage' : '사용량'], ['wafa_plan.html', '💳', EN ? 'Plans' : '요금'], ['wafa_start.html?home=1', '⚙️', EN ? 'Me' : '나 · 설정']];
    nav.innerHTML = L.map(function(x, i){ return '<a href="' + x[0] + '"' + (i === 1 ? ' id="tabContacts"' : '') + (i === cur ? ' class="on" aria-current="page"' : '') +
      '><i aria-hidden="true">' + x[1] + '</i><span class="tbt">' + x[2] + '</span></a>'; }).join('');
    nav.classList.add('wf5');
    var st = document.createElement('style');
    st.textContent = '.tabbar.wf5{display:grid !important;grid-template-columns:repeat(5,minmax(0,1fr))}' +
      '.tabbar.wf5 a{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px 10px;font-size:11.5px;font-weight:700;text-decoration:none}' +
      '.tabbar.wf5 a i{font-style:normal;font-size:20px;line-height:1}.tabbar.wf5 a.on{color:#37B3A8}';
    document.head.appendChild(st);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
