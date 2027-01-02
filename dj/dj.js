/* 🎵 DJ 위브 (2026-12-28 · 12-29 네 종류) — wafa.kr/dj/  · 서버 wafa/sql/45_dj.sql · 찾기 functions/dj-search
   방 종류: me = ① 내 전용 DJ · onair = ② 신청곡 방송 · group = ③ 가족 · 소모임 · cafe = ④ 음악다방
   방 주소: /dj/?r=abc123 · 손님: 기기마다 guest 값 + 닉네임 (로그인 없이)
   읽기는 dj_state 하나로 (비공개 방 보호) · 바뀌면 방마다 비밀 채널(dj-<tok>)로 신호 → 다시 읽기 · 신호가 없어도 몇 초마다 읽기
   재생: 유튜브 공식 플레이어를 화면에 보이게만 — 화면을 끄면 멈춤(유튜브 규칙)
   다른 앱에서 만들기: /dj/?new=group&name=…&src=dantok:… */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var lang = (LS.get('upr_lang') || (LS.get('alias_lang_v1') === 'kr' ? 'ko' : LS.get('alias_lang_v1')) || (navigator.language || 'ko')).slice(0, 2);
  var EN = lang !== 'ko';
  // 🌍 16개 언어 고르기 (중고폰 부활과 같은 열쇠 upr_lang — 한국어 · 영어 말고는 영어 화면을 번역기(up/tr.js)가 그 언어로)
  var LANGS = [['ko','한국어'],['en','English'],['ja','日本語'],['zh-Hans','简体中文'],['zh-Hant','繁體中文'],['es','Español'],['fr','Français'],['de','Deutsch'],['pt','Português'],['ru','Русский'],['ar','العربية'],['hi','हिन्दी'],['vi','Tiếng Việt'],['th','ไทย'],['id','Bahasa Indonesia'],['it','Italiano']];
  var LANGF = (function () { var u = LS.get('upr_lang'); if (u && LANGS.some(function (x) { return x[0] === u; })) return u; return EN ? 'en' : 'ko'; })();
  function langPick() {
    return '<select class="pill" id="lgP" aria-label="Language" style="max-width:120px">' + LANGS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === LANGF ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
  }
  function langWire() {
    var el = document.getElementById('lgP'); if (!el) return;
    el.onchange = function () { LS.set('upr_lang', el.value); LS.set('alias_lang_v1', el.value === 'ko' ? 'kr' : 'en'); location.reload(); };
  }
  var T = {
    roleQ: ['어떻게 쓰실 건가요?', 'How will you use DJ Weve?'],
    roleL: ['🎧 시청자 이용화면', '🎧 Listener'], roleLs: ['초대받은 방 · 음악다방 · 신청곡 방송에 들어가 함께 듣고 신청해요. 로그인 없이 바로 시작해요.', 'Join rooms, music cafés and request shows to listen and request. No sign-in needed.'],
    roleH: ['🎙 진행DJ 이용화면', '🎙 Host DJ'], roleHs: ['내 방을 만들고 진행해요. 신청곡 · 채팅 · 1:1을 받고 순서를 정해요. 이용권이 필요해요.', 'Create and host your own rooms; take requests, chat and messages. A pass is required.'],
    roleSw: ['바꾸기', 'Switch'], roleNote: ['고른 화면은 기억해 둬요. 위쪽 버튼으로 언제든 바꿀 수 있어요.', 'We remember your choice. Switch anytime at the top.'],
    lisHero: ['함께 듣고 신청해요', 'Listen and request together'], lisP: ['받은 방 코드로 들어가거나, 지금 열려 있는 음악다방 · 신청곡 방송을 골라 들어가세요.', 'Enter a room code you received, or pick an open music café or request show.'],
    hostHero: ['내 방을 만들어 진행해요', 'Create and host your room'], hostP: ['방 종류를 고르면 바로 만들어져요. 만든 방의 코드나 링크를 보내 초대하세요.', 'Pick a room type to create it, then share the code or link.'],
    myRooms: ['내가 들어갔던 방', 'Rooms you visited'], booth: ['DJ 부스', 'DJ booth'],
    hostPromo: ['💡 음악다방 · 신청곡 방송이 인기를 얻으면, 청취자가 보낸 응원 별이 별 1개당 55원씩 내 이용권 적립금으로 쌓여요. 사랑받는 방송일수록 이용권 · AI 보충권 비용을 크게 줄이면서 운영할 수 있어요.', '💡 When your music café or request show gets popular, every cheer star adds ₩55 to your pass credit. The more listeners love it, the less you pay for passes and AI top-ups.'],
    cheerB: ['⭐ 응원', '⭐ Cheer'], cheerT: ['⭐ DJ 응원하기', '⭐ Cheer the DJ'],
    cheerNote: ['응원 별을 보내면 채팅에 응원 한 줄이 남아요.', 'Your cheer shows in the chat.'],
    noDiscrim: ['⭐ 응원은 선택이에요. 응원 별을 사지 않아도 듣기 · 신청곡 순서 · 채팅 · 1:1에서 아무런 차별이 없어요.', '⭐ Cheering is optional. Without stars you get exactly the same listening, request order, chat and messages.'],
    noDiscrimHost: ['응원 여부로 청취자를 차별하지 말아 주세요. 신청곡 순서는 응원과 관계없이 정해지고, 응원했다고 먼저 틀어 주거나 응원하지 않았다고 불이익을 주면 안 돼요.', 'Please never treat listeners differently for cheering. Request order does not depend on cheers; do not favour cheerers or penalise others.'],
    starH: ['⭐ 응원 별', '⭐ Cheer stars'], starP: ['음악다방 · 신청곡 방송에서 마음에 드는 DJ에게 별을 보내 응원할 수 있어요. 별 1개 110원이고, 55원이 DJ의 이용권 적립금으로 쌓여요.', 'Send stars to a music-café or request-show DJ you like. Each star is 110 KRW; 55 KRW goes to the DJ’s pass credit.'],
    starLogin: ['별은 로그인한 뒤에 살 수 있어요.', 'Sign in to buy stars.'],
    cheerLogin: ['응원은 로그인한 뒤에 할 수 있어요.', 'Sign in to cheer.'], myStars: ['내 별 {n}개', 'My stars: {n}'], cheerMsg: ['한마디 (선택, 60자)', 'A short message (optional)'],
    cheerSent: ['⭐ 응원을 보냈어요', '⭐ Cheer sent'], noStars: ['별이 모자라요.', 'Not enough stars.'], buyStars: ['별 구매', 'Buy stars'], selfCheer: ['내 방에는 응원을 보낼 수 없어요.', 'You can’t cheer your own room.'],
    moneyLink: ['계좌 · 송금 안내는 쓸 수 없어요.', 'Bank or payment details are not allowed.'],
    creditB: ['💰 적립금', '💰 Credit'], creditT: ['💰 응원 적립금', '💰 Cheer credit'],
    creditBal: ['적립금 {n}원', 'Credit ₩{n}'], creditExp: ['유효기간 {d}까지 (마지막 적립일부터 2년)', 'Valid until {d} (2 years from the last credit)'],
    creditRule: ['청취자가 보낸 응원 별 1개당 55원이 쌓여요. 적립금은 DJ 이용권 · AI 보충권으로만 바꿀 수 있고, 현금으로 받거나 남에게 넘기거나 환불받을 수 없어요. 방을 닫거나 탈퇴해도 돌려받을 수 없어요.', 'Each cheer star adds ₩55. Credit can only be exchanged for DJ passes or AI top-ups — no cash-out, transfer or refund, even if you close your room or leave.'],
    creditUse: ['적립금으로 바꾸기', 'Exchange credit'], creditGo: ['바꾸기', 'Exchange'], creditAsk: ['적립금 {p}원으로 「{n}」을(를) 넣을까요?', 'Use ₩{p} credit for “{n}”?'],
    creditDone: ['적립금 {p}원으로 「{n}」을(를) 넣었어요. 남은 적립금 {b}원', 'Added “{n}” for ₩{p}. Credit left: ₩{b}'], creditShort: ['적립금이 모자라요.', 'Not enough credit.'],
    creditNew: ['⭐ {who}님이 별 {s}개로 응원했어요 → 적립금 +{w}원', '⭐ {who} cheered with {s} stars → +₩{w} credit'], creditNow: ['지금 적립금 {n}원', 'Credit now: ₩{n}'],
    creditLog: ['최근 기록', 'Recent'], cl_star: ['⭐ 응원', '⭐ Cheer'], cl_use: ['🔁 바꿈', '🔁 Exchanged'], cl_expire: ['⏳ 기간 만료', '⏳ Expired'],
    toRadio: ['방송으로 수익을 내고 싶으세요?', 'Want to earn from your show?'], toRadioGo: ['위브 라디오 방송국 열기', 'Open a Weve Radio station'], boothGo: ['PC에서 진행하기 (DJ 부스)', 'Host from a PC (DJ booth)'],
    tag: ['말로 신청하면 찾아서 틀어 드려요', 'Say a song — DJ Weve finds and plays it'],
    heroP: ['나만의 DJ, 가족 음악방, 음악다방, 신청곡 방송까지. 같은 노래를 같은 순간에 함께 들어요.', 'Your own DJ, family rooms, music cafés and request shows — the same song at the same moment.'],
    m_me: ['🎧', '내 전용 DJ', '언제든 말하면 바로 찾아 틀어 줘요', 'My own DJ', 'Say a song any time — it plays right away'],
    m_group: ['👨‍👩‍👧', '가족 · 소모임', '우리끼리만 신청하고 같이 들어요', 'Family · Group', 'Only your group can join and request'],
    m_cafe: ['☕', '음악다방', '들어오자마자 신청하는 작은 음악 카페', 'Music café', 'A cozy café — walk in and request'],
    m_onair: ['📻', '신청곡 방송', '미리 사연 받고 정한 시각에 방송', 'Request show', 'Collect stories first, go on air on time'],
    m_station: ['📻', '방송국', '', 'Station', ''],
    roomName: ['방 이름', 'Room name'], make: ['만들기', 'Create'], cancel: ['닫기', 'Close'],
    lockT: ['누가 들어올 수 있나요?', 'Who can join?'], lk_link: ['링크를 받은 사람 누구나', 'Anyone with the link'], lk_pin: ['입장 암호를 아는 사람만', 'Only people with the passcode'],
    lk_approve: ['방장이 허락한 사람만', 'Only people I approve'], pinP: ['입장 암호 (숫자 4~8자리)', 'Passcode (4–8 digits)'],
    cafeIntro: ['가게 소개 (예: 7080 포크와 발라드가 흐르는 다방)', 'Café intro'], djName: ['DJ 이름 (예: DJ 별)', 'DJ name'], mood: ['분위기 (예: 비 오는 날 · 추억)', 'Mood'],
    listCafe: ['「음악다방 골목」에 올려 누구나 찾아오게', 'List in the café street so anyone can visit'],
    showT: ['방송 제목', 'Show title'], showAt: ['방송 시작', 'Goes on air'], closeAt: ['신청 마감 (비우면 방송 시작 때까지)', 'Requests close (empty = until on air)'],
    showIntro: ['고지문 (예: 토요일 밤 9시, 겨울 추억의 노래와 사연을 기다립니다)', 'Announcement'], listShow: ['「방송 편성표」에 올려 누구나 찾아오게', 'List in the show schedule'],
    needTime: ['방송 시각을 정해 주세요', 'Please set the air time'], pinForm: ['입장 암호는 숫자 4~8자리예요', 'Passcode must be 4–8 digits'],
    shows: ['📻 방송 편성표', '📻 Show schedule'], cafes: ['☕ 음악다방 골목', '☕ Café street'], onAirNow: ['방송 중', 'ON AIR'],
    recent: ['최근 들어간 방', 'Recent rooms'], join: ['방 코드로 들어가기', 'Join with a room code'], go: ['들어가기', 'Join'],
    nickT: ['닉네임을 알려 주세요', 'Your nickname'], nickP: ['방에서 보일 이름 (예: 딸 지은)', 'Name shown in the room'], ok: ['확인', 'OK'],
    share: ['📣 부르기', '📣 Invite'], listeners: ['{n}명 듣는 중', '{n} listening'],
    tapStart: ['▶ 탭해서 함께 듣기 시작', '▶ Tap to start listening'], tapStartMe: ['▶ 탭해서 듣기 시작', '▶ Tap to start'], tapSub: ['휴대폰은 한 번 눌러야 소리가 나요', 'Phones need one tap to play sound'],
    nothing: ['아직 신청곡이 없어요.<br>아래에서 말이나 글로 신청해 보세요 🎙', 'No songs yet.<br>Request one below 🎙'],
    ended: ['방송이 끝났어요. 들어 주셔서 고마워요 🙏', 'The show has ended. Thank you 🙏'],
    reqBy: ['{n} 신청', 'requested by {n}'], with: [' · 함께 {n}명', ' · +{n}'], bg: ['🎼 배경음악', '🎼 Background'],
    reqT: ['🎙 신청하기', '🎙 Request a song'], reqTme: ['🎙 듣고 싶은 노래', '🎙 What to play'], reqTair: ['📮 신청곡 · 사연 보내기', '📮 Send a request & story'],
    reqP: ['예: 아이유 좋은 날, 엄마 생신 축하해요', 'e.g. Coldplay Yellow, happy birthday mom'],
    reqHint: ['가수와 노래 이름, 사연을 말하거나 적어 주세요. 「비 오는 날 듣기 좋은 노래」도 돼요.', 'Say or type an artist and song, plus a message. Moods work too.'],
    reqHintAir: ['보내 주신 신청곡과 사연 중에서 DJ가 골라 방송 때 틀어 드려요.', 'The DJ picks from your requests and plays them on air.'],
    find: ['찾기', 'Find'], rec: ['듣고 있어요… 말씀이 끝나면 다시 눌러 주세요', 'Listening… tap again when done'], finding: ['찾는 중…', 'Searching…'],
    pick: ['이 곡 신청', 'Request this'], pickMe: ['이 곡 틀기', 'Play this'], others: ['다른 후보 보기', 'Other results'], note: ['사연 (선택)', 'Message (optional)'],
    kind: { mv: ['공식 MV', 'MV'], live: ['라이브', 'Live'], lyrics: ['가사', 'Lyrics'], cover: ['커버', 'Cover'], audio: ['음원', 'Audio'], etc: ['', ''] },
    added: ['신청했어요! 🎶', 'Requested! 🎶'], addedAir: ['신청이 접수됐어요! 📮 DJ가 고르면 방송에 나와요', 'Sent! 📮 The DJ will pick songs for the show'],
    merged: ['같은 곡을 신청한 분이 있어 「함께 신청」으로 합쳤어요 🤝', 'Someone already requested it — added you as "+1" 🤝'],
    already: ['이미 신청하신 곡이에요', 'You already requested this'], recentE: ['30분 안에 들은 곡이에요. 그래도 신청할까요?', 'Played in the last 30 min. Request anyway?'],
    myLimit: ['한 사람이 기다리는 곡은 3곡까지예요', 'Up to 3 waiting songs per person'], full: ['신청곡 줄이 꽉 찼어요', 'The queue is full'], closed: ['신청이 마감됐어요', 'Requests are closed'],
    t_q: ['🎶 다음 곡', '🎶 Up next'], t_h: ['🕘 들은 곡', '🕘 Played'], t_p: ['⭐ 플레이리스트', '⭐ Playlists'], t_m: ['💬 방명록', '💬 Guestbook'], t_mg: ['💬 한마디', '💬 Notes'],
    t_in: ['📥 신청함', '📥 Inbox'], t_order: ['🎶 방송 순서', '🎶 Run-down'], t_mine: ['📮 내 신청', '📮 My requests'], t_mem: ['👥 멤버', '👥 Members'],
    qEmpty: ['기다리는 곡이 없어요', 'Nothing waiting'], inEmpty: ['아직 들어온 신청이 없어요', 'No requests yet'],
    me2: ['👍 나도', '👍 Me too'], remove: ['빼기', 'Remove'], skip: ['⏭ 넘기기', '⏭ Skip'], skipV: ['⏭ 넘기기 {v}/{n}', '⏭ Skip {v}/{n}'],
    pause: ['⏸ 멈춤', '⏸ Pause'], resume: ['▶ 계속', '▶ Resume'], save: ['⭐ 저장', '⭐ Save'], solo: ['🎧 나만 따로', '🎧 On my own'], together: ['🤝 함께 듣기로', '🤝 Together'],
    djVoice: ['🎙 AI DJ 목소리 듣기 (이 폰)', '🎙 Hear the AI DJ voice (this phone)'],
    setT: ['⚙️ 방장 설정', '⚙️ Host settings'], vPre: ['곡 앞에 DJ 소개 멘트 (신청자 · 사연)', 'DJ intro before each song'],
    vPost: ['곡 뒤에 마무리 멘트', 'DJ wrap-up after each song'], vNote: ['AI 목소리예요. 듣는 분은 각자 끌 수 있어요.', 'AI voice. Each listener can turn it off.'],
    autoNext: ['신청곡이 없으면 비슷한 곡 이어 틀기', 'When nothing is requested, keep playing similar songs'],
    bgT: ['신청곡이 없을 때 배경음악', 'Background music when nothing is requested'], bg_off: ['틀지 않기', 'None'], bg_hist: ['이 방에서 나온 곡 중에서', 'From songs played here'], bg_pl: ['내 플레이리스트에서', 'From my playlist'],
    saveSet: ['설정 저장', 'Save settings'], savedSet: ['저장했어요', 'Saved'], aiVoice: ['🎙 AI DJ', '🎙 AI DJ'],
    loginPl: ['로그인하면 마음에 드는 곡을 플레이리스트로 모아 둘 수 있어요.', 'Sign in to save songs to playlists.'], login: ['로그인', 'Sign in'],
    newPl: ['새로 만들기', 'New playlist'], plName: ['플레이리스트 이름', 'Playlist name'], saveHist: ['이 방에서 들은 곡 모두 저장', 'Save everything played here'],
    toRoom: ['방에 모두 신청', 'Request all'], saved: ['저장했어요 ⭐', 'Saved ⭐'], pickPl: ['어디에 저장할까요?', 'Save to which playlist?'],
    copied: ['링크를 복사했어요. 단톡방에 붙여 넣어 주세요', 'Link copied — paste it in your chat'],
    sh_group: ['🎵 DJ 위브 「{r}」 방에서 같이 들어요! 노래 신청도 돼요 →', '🎵 Listen together in "{r}" on DJ Weve →'],
    sh_cafe: ['☕ 음악다방 「{r}」에 놀러 오세요. 들어오자마자 신청곡 OK →', '☕ Visit the music café "{r}" — request songs right away →'],
    sh_onair: ['📻 「{r}」 {t} 방송! 신청곡과 사연을 받아요 →', '📻 "{r}" goes on air {t}! Send your requests →'],
    sh_pin: [' (입장 암호는 따로 알려 드릴게요)', ' (I will tell you the passcode)'],
    e_not_ready: ['노래 찾기를 준비 중이에요. 잠시 뒤 다시 해 주세요.', 'Song search is being set up. Please try later.'], e_day_limit: ['오늘 찾기를 너무 많이 했어요. 내일 다시 해 주세요.', 'Too many searches today.'],
    e_quota: ['오늘 찾기가 많이 몰렸어요. 잠시 뒤 다시 해 주세요.', 'Search is busy today. Try again later.'], e_fail: ['잠시 뒤 다시 해 주세요.', 'Please try again.'],
    e_stt: ['잘 못 알아들었어요. 다시 말하거나 적어 주세요.', 'Could not catch that. Please try again.'], e_no_room: ['없는 방이에요. 링크를 확인해 주세요.', 'Room not found.'],
    e_private: ['내 전용 DJ 방이라 주인만 들어갈 수 있어요.', 'This is a private DJ room.'], e_banned: ['이 방에는 들어갈 수 없어요.', 'You cannot enter this room.'],
    e_no_access: ['이 방에 들어가 있지 않아요.', 'You are not in this room.'], e_too_many: ['오늘 방을 너무 많이 만들었어요.', 'Too many rooms today.'],
    pinT: ['🔒 입장 암호를 넣어 주세요', '🔒 Enter the passcode'], pinWrong: ['암호가 맞지 않아요', 'Wrong passcode'], pinLock: ['너무 많이 틀렸어요. 1시간 뒤 다시 해 주세요.', 'Too many tries. Try in an hour.'],
    waitT: ['🙋 방장에게 들어가도 되는지 물어봤어요', '🙋 Asked the host to let you in'], waitS: ['허락하면 바로 열려요. 이 화면을 켜 두세요.', 'It opens as soon as the host approves.'],
    knock: ['들어가기 요청', 'Ask to join'],
    noFound: ['찾은 곡이 없어요. 가수나 제목을 바꿔 보세요.', 'No results. Try other words.'], micNo: ['마이크를 쓸 수 없어요. 글로 적어 주세요.', 'Microphone unavailable — please type.'],
    rules: ['유튜브 영상을 화면에 띄워 재생해요(광고 포함). 화면을 끄면 멈춰요.', 'Plays YouTube videos on screen (ads included). Stops when the screen is off.'],
    owner: ['방장', 'Host'], heard: ['들은 말: ', 'Heard: '],
    chatT: ['💬 실시간 채팅', '💬 Live chat'], chatP: ['채팅 남기기 (모두에게 보여요)', 'Say something (everyone sees it)'], chatHint: ['방장은 글을 📌 띄우거나 🙈 가리고 🚫 내보낼 수 있어요. 신고 3번이면 숨겨져요. 연락처 · 계좌는 쓰지 마세요.', 'The host can 📌 pin, 🙈 hide or 🚫 ban. 3 reports hide a message. Do not post contacts or bank details.'],
    dmBtn: ['💌 방장에게 1:1', '💌 Message the host'], dmBox: ['💌 1:1 함', '💌 Messages'], dmNote: ['방장과 둘만 보는 대화예요. 방 화면에는 나오지 않아요.', 'Only you and the host see this. It never shows in the room.'],
    dmLogin: ['답장을 받으려면 로그인해 주세요.', 'Please sign in to get replies.'], dmP: ['몰래 보낼 사연 · 하고 싶은 말', 'Your message'], dmFirst: ['방장에게 먼저 말을 걸어 보세요.', 'Start the conversation.'],
    dmHostNote: ['손님이 먼저 보낸 대화에만 답장할 수 있어요.', 'You can reply only to guests who wrote first.'], dmNone: ['아직 받은 1:1이 없어요.', 'No messages yet.'], block: ['차단', 'Block'], back: ['목록', 'Back'], reply: ['답장', 'Reply'],
    e_len: ['500자까지 쓸 수 있어요', 'Up to 500 characters'],
    e_banned: ['이 방 채팅을 쓸 수 없어요', 'You cannot chat in this room'], e_blocked: ['이 방에 보낼 수 없어요', 'You cannot message this room'], e_self: ['내 방이에요 — 1:1 함에서 답장해요', 'This is your room'],
    memoP: ['한마디 남기기 (100자)', 'Leave a note (100 chars)'], memoGo: ['남기기', 'Post'], memoEmpty: ['첫 한마디를 남겨 주세요 ☕', 'Be the first to leave a note ☕'],
    e_bad_word: ['고운 말로 남겨 주세요 🙏', 'Please keep it kind 🙏'], e_no_phone: ['전화번호는 남길 수 없어요 (개인정보 보호)', 'Phone numbers are not allowed'], e_slow: ['조금 뒤에 다시 남겨 주세요', 'Please wait a moment'],
    report: ['🚩 신고', '🚩 Report'], reported: ['신고했어요. 살펴볼게요.', 'Reported. Thank you.'], del: ['지우기', 'Delete'],
    approve: ['허락', 'Let in'], kick: ['내보내기', 'Remove'], reIn: ['다시 들이기', 'Let back in'], st_wait: ['기다리는 중', 'waiting'], st_out: ['내보냄', 'removed'],
    pickIn: ['✅ 채택', '✅ Pick'], noPick: ['다음에', 'Not now'], picked: ['채택했어요', 'Picked'], st_pend: ['접수됨', 'Received'], st_no: ['이번엔 못 틀어요', 'Not this time'], st_wait2: ['방송 순서에 들어감', 'In the run-down'],
    startNow: ['🔴 지금 방송 시작', '🔴 Go on air now'], endNow: ['방송 끝내기', 'End the show'], endQ: ['방송을 끝낼까요?', 'End the show?'],
    toAir: ['방송까지', 'Until on air'], closesAt: ['신청 마감 {t}', 'Requests close {t}'], ics: ['📅 내 달력에 넣기', '📅 Add to my calendar'],
    back: ['‹ 처음으로', '‹ Home'],
    acctNo: ['방을 만드는 분은 로그인 · 이용권이 필요해요. 초대받아 들어오는 분은 무료예요.', 'Hosts need to sign in with a pass. Invited guests join free.'],
    acct: ['🤖 AI {n}회 · {d}까지', '🤖 {n} AI · until {d}'], acctNone: ['이용권이 없어요', 'No pass'], shop: ['💳 이용권 · 🎙 내 목소리', '💳 Passes · 🎙 My voice'],
    needPlan: ['방을 만들려면 이용권이 필요해요', 'You need a pass to create a room'], noBuyHere: ['이 앱에서는 이용권을 구매할 수 없어요.', 'Passes can’t be purchased in this app.'],
    e_expired: ['방장 이용권이 끝나 이 방은 쉬고 있어요.', 'This room is paused — the host’s pass has ended.'], expiredMine: ['이용권이 끝나 방이 쉬고 있어요. 이용권을 사면 바로 다시 열려요.', 'Your pass ended. Buy a pass to reopen the room.'],
    e_ai_empty: ['방장 AI 횟수가 다 떨어졌어요. 글로 적어 신청해 주세요.', 'The host is out of AI. Please type your request.'],
    aiOutOwner: ['🤖 AI 횟수가 다 떨어져 DJ 멘트 · 말로 신청 · 비슷한 곡이 쉬고 있어요.', '🤖 Out of AI — DJ lines, voice requests and similar songs are paused.'], aiLeft: ['🤖 남은 AI {n}회', '🤖 {n} AI left'],
    jT: ['🎙 내 목소리(징글) 넣기', '🎙 My voice jingles'], jWhen: ['언제 틀까요?', 'When to play'], j_off: ['끔', 'Off'], j_every: ['곡마다', 'Before every song'], j_n3: ['3곡마다', 'Every 3 songs'],
    j_rand: ['가끔(무작위)', 'Now and then'], j_start: ['방(방송)을 시작할 때만', 'Only at the start'], jNone: ['아직 녹음한 목소리가 없어요.', 'No recordings yet.'], jMake: ['녹음 · 올리기', 'Record / upload'], jSave: ['징글 저장', 'Save jingles'],
    login2: ['로그인', 'Sign in'], roomLang: ['🌍 AI DJ 진행 언어', '🌍 AI DJ language'], reportRoom: ['이 방 신고', 'Report this room'], yesBtn: ['네', 'Yes'], noBtn: ['아니요', 'No']
  };
  function t(k, v) { var x = T[k]; var s = Array.isArray(x) ? x[EN ? 1 : 0] : k; if (v) for (var n in v) s = s.split('{' + n + '}').join(v[n]); return s; }
  function mt(m, i) { var x = T['m_' + m]; return i === 0 ? x[0] : x[EN ? i + 2 : i]; }   // 종류: 0 그림 · 1 이름 · 2 설명
  function kindL(k) { var x = T.kind[k] || T.kind.etc; return x[EN ? 1 : 0]; }
  function toast(m, ms) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 2600); }
  function fmtT(iso) { if (!iso) return ''; return new Date(iso).toLocaleString(EN ? 'en-US' : 'ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' }); }
  function localInput(iso) { if (!iso) return ''; var d = new Date(iso), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  // 화면 안에서 묻기 (앱 안에서는 confirm 창이 안 뜨는 경우가 있어)
  function ask(msg, cb) {
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card"><h2>' + esc(msg) + '</h2><div class="row"><button class="btn" style="flex:1" data-y>' + esc(t('yesBtn')) + '</button><button class="btn g" style="flex:1" data-n>' + esc(t('noBtn')) + '</button></div></div>';
    document.body.appendChild(m);
    m.querySelector('[data-y]').onclick = function () { m.remove(); cb(); }; m.querySelector('[data-n]').onclick = function () { m.remove(); };
  }

  var guest = LS.get('dj_guest');
  if (!guest || !/^[A-Za-z0-9_-]{12,64}$/.test(guest)) { guest = 'g' + Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (b) { return (b % 36).toString(36); }).join(''); LS.set('dj_guest', guest); }
  var nick = LS.get('dj_nick') || '';
  var P = new URLSearchParams(location.search);
  var code = (P.get('r') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  // 📻 48: 다른 화면(보이는 개인 라디오 방송국)이 이 엔진을 품을 때 — window.DJ_EMBED = { code, onBuild(), onState() }
  var EMB = window.DJ_EMBED || null; if (EMB && EMB.code) code = String(EMB.code);
  // 다른 앱(단톡 등)에서 만든 방: 방장 열쇠가 #g=… 로 옴 → 이 방에서는 그 열쇠로 (주소에서는 지움)
  (function () {
    var m = /[#&]g=([A-Za-z0-9_-]{12,64})/.exec(location.hash || '');
    if (code && m) { LS.set('dj_g_' + code, m[1]); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    var k = code && LS.get('dj_g_' + code); if (k && /^[A-Za-z0-9_-]{12,64}$/.test(k)) guest = k;
  })();
  var sb = window.AL && AL.sb;
  if (/DJWeve|WeveRadio/.test(navigator.userAgent) && window.AL) AL.registerPush = async function () { return false; };   // DJ 앱은 알림을 쓰지 않음
  // 노래가 나오는 동안 화면이 꺼지지 않게 (유튜브는 화면이 꺼지면 멈춤) — 앱이면 앱 창구, 브라우저면 Wake Lock
  var WK = null;
  function keepAwake(on) {
    try { if (window.AliasNative && typeof AliasNative.keepAwake === 'function') { AliasNative.keepAwake(!!on); return; } } catch (e) {}
    try { if (on && navigator.wakeLock && !WK) navigator.wakeLock.request('screen').then(function (w) { WK = w; w.addEventListener('release', function () { WK = null; }); }, function () {}); else if (!on && WK) { WK.release(); WK = null; } } catch (e) {}
  }
  var S = { room: null, queue: [], memos: [], members: [], owner: false, joined: false, off: 0, listeners: 1, solo: false, voiceOn: LS.get('dj_voice') !== '0',
            started: false, player: null, ytReady: false, loaded: null, introFor: null, tab: null, live: false, autoFor: null, built: false };
  // 이 화면에서 이용권을 살 수 있나 (DJ · 라디오 앱 또는 인터넷) — 다른 앱 안에서는 사는 곳을 안내하지 않음(스토어 규칙)
  function shopOk() {
    if (window.AliasNative && /DJWeve|WeveRadio/.test(navigator.userAgent)) return true;
    if (window.AliasNative || window.KFNative || window.BurumApp) return false;
    try { if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) return false; } catch (e) { return false; }
    if (window.webkit && window.webkit.messageHandlers && Object.keys(window.webkit.messageHandlers).length) return false;
    return !/; wv\)/.test(navigator.userAgent);
  }
  async function rpc(fn, args) { try { var r = await sb.rpc(fn, args || {}); return r && r.data; } catch (e) { return null; } }

  function rememberRoom(r) {
    var L = []; try { L = JSON.parse(LS.get('dj_rooms') || '[]'); } catch (e) {}
    L = L.filter(function (x) { return x.c !== r.code; }); L.unshift({ c: r.code, n: r.name, m: r.mode }); LS.set('dj_rooms', JSON.stringify(L.slice(0, 10)));
  }
  function askNick(cb) {
    if (nick) return cb(nick);
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card"><h2>' + esc(t('nickT')) + '</h2><input class="in" id="nkIn" maxlength="20" placeholder="' + esc(t('nickP')) + '"><button class="btn" id="nkGo">' + esc(t('ok')) + '</button></div>';
    document.body.appendChild(m); $('nkIn').focus();
    var done = function () { var v = $('nkIn').value.trim(); if (!v) return; nick = v.slice(0, 20); LS.set('dj_nick', nick); m.remove(); cb(nick); };
    $('nkGo').onclick = done; $('nkIn').onkeydown = function (e) { if (e.key === 'Enter') done(); };
  }

  /* ───────── 처음 화면 ───────── */
  // 🎧 / 🎙 첫 화면 두 갈래 (2026-12-31): 시청자 이용화면 · 진행DJ 이용화면 — 고른 것은 기억 · 위쪽 「바꾸기」
  function role() { var r = P.get('as') || LS.get('dj_role'); if (P.get('new')) r = 'host'; return r === 'host' || r === 'listen' ? r : ''; }
  function setRole(r) { LS.set('dj_role', r); if (P.get('as')) history.replaceState(null, '', location.pathname); home(); }
  function roleTop(r) {
    return '<div class="top"><div class="logo" style="white-space:nowrap">🎵 DJ <span>위브</span></div><div class="sp"></div>' +
      (r ? '<button class="pill" style="font-size:12px;padding:6px 10px;white-space:nowrap" id="roleSw" title="' + esc(t('roleSw')) + '">' + esc(r === 'host' ? t('roleH') : t('roleL')) + ' ⇄</button>' : '') + langPick() + '</div>';
  }
  async function home() {
    var r = role();
    if (!r) {
      $('app').innerHTML = roleTop('') + '<div class="card hero"><h1>' + esc(t('tag')) + '</h1><p>' + esc(t('heroP')) + '</p></div>' +
        '<h2 style="margin:6px 4px 0">' + esc(t('roleQ')) + '</h2>' +
        '<button class="tcard" data-role="listen" style="padding:22px 18px"><b style="font-size:22px">' + esc(t('roleL')) + '</b><span>' + esc(t('roleLs')) + '</span></button>' +
        '<button class="tcard" data-role="host" style="padding:22px 18px"><b style="font-size:22px">' + esc(t('roleH')) + '</b><span>' + esc(t('roleHs')) + '</span></button>' +
        '<p class="note">' + esc(t('roleNote')) + '</p><p class="note">' + esc(t('rules')) + '</p>';
      document.querySelectorAll('[data-role]').forEach(function (b) { b.onclick = function () { setRole(b.dataset.role); }; });
      langWire(); return;
    }
    var L = []; try { L = JSON.parse(LS.get('dj_rooms') || '[]'); } catch (e) {}
    var recent = L.length ? '<div class="card"><h2>' + esc(r === 'host' ? t('myRooms') : t('recent')) + '</h2>' + L.map(function (x) { return '<a class="btn g s" style="justify-content:flex-start;text-decoration:none" href="?r=' + esc(x.c) + '">' + (x.m && T['m_' + x.m] ? mt(x.m, 0) : '🎧') + ' ' + esc(x.n || x.c) + '</a>'; }).join('') + '</div>' : '';
    var joinC = '<div class="card"><h2>' + esc(t('join')) + '</h2><div class="row"><input class="in" id="jc" maxlength="8" style="flex:1" placeholder="abc123"><button class="btn s" id="jg">' + esc(t('go')) + '</button></div></div>';
    if (r === 'listen') {
      $('app').innerHTML = roleTop(r) + '<div class="card hero"><h1>' + esc(t('lisHero')) + '</h1><p>' + esc(t('lisP')) + '</p></div>' + joinC +
        '<div class="card" id="shows" hidden><h2>' + esc(t('shows')) + '</h2><div class="list" id="showL"></div></div>' +
        '<div class="card" id="cafes" hidden><h2>' + esc(t('cafes')) + '</h2><div class="list" id="cafeL"></div></div>' + recent +
        '<div class="card" id="starC"><h2>' + esc(t('starH')) + '</h2><p class="note" style="margin:0">' + esc(t('starP')) + '</p><div class="row" id="starR" style="align-items:center"></div><p class="note" style="margin:0">' + esc(t('noDiscrim')) + '</p></div>' +
        '<p class="note">' + esc(t('rules')) + '</p>';
    } else {
      $('app').innerHTML = roleTop(r) + '<div class="card hero"><h1>' + esc(t('hostHero')) + '</h1><p>' + esc(t('hostP')) + '</p></div>' +
        '<div class="card" id="acct" style="flex-direction:row;align-items:center;flex-wrap:wrap"></div>' +
        '<div class="types">' + ['me', 'group', 'cafe', 'onair'].map(function (m) {
          return '<button class="tcard" data-new="' + m + '"><span class="e">' + mt(m, 0) + '</span><b>' + esc(mt(m, 1)) + '</b><span>' + esc(mt(m, 2)) + '</span></button>'; }).join('') + '</div>' +
        '<div class="card" style="background:linear-gradient(135deg,rgba(124,58,237,.12),rgba(219,39,119,.12))"><p style="margin:0;font-weight:700;line-height:1.6">' + esc(t('hostPromo')) + '</p><p class="note" style="margin:4px 0 0">' + esc(t('noDiscrimHost')) + '</p></div>' +
        recent + joinC + '<a class="btn g s pcOnly" href="booth.html" style="text-decoration:none">🖥 ' + esc(t('boothGo')) + '</a><p class="note" style="text-align:center">' + esc(t('toRadio')) + ' <a href="../radio/?as=host" style="color:var(--p);font-weight:800">📻 ' + esc(t('toRadioGo')) + '</a></p><p class="note">' + esc(t('rules')) + '</p>';
    }
    $('roleSw').onclick = function () { setRole(r === 'host' ? 'listen' : 'host'); };
    document.querySelectorAll('[data-new]').forEach(function (b) { b.onclick = function () { newRoom(b.dataset.new, ''); }; });
    $('jg').onclick = function () { var c = $('jc').value.trim().toLowerCase(); if (c) location.href = '?r=' + encodeURIComponent(c); };
    if (P.get('new')) newRoom(P.get('new'), P.get('name') || '');
    if (r === 'host') acct();
    langWire();
    if (r !== 'listen') return;
    starRow();
    var sh = await rpc('dj_onair_list'), cf = await rpc('dj_cafe_list');
    if (sh && sh.length) { $('shows').hidden = false; $('showL').innerHTML = sh.map(function (x) {
      return '<a class="song" style="text-decoration:none;color:inherit" href="?r=' + esc(x.code) + '"><div class="t"><b>📻 ' + esc(x.name) + ' ' + (x.state === 'live' ? '<i class="badge live">' + esc(t('onAirNow')) + '</i>' : '') + '</b><span>' +
        esc(fmtT(x.on_air_at)) + (x.dj_name ? ' · ' + esc(x.dj_name) : '') + '</span>' + (x.intro ? '<span style="display:block">' + esc(x.intro) + '</span>' : '') + '</div></a>'; }).join(''); }
    if (cf && cf.length) { $('cafes').hidden = false; $('cafeL').innerHTML = cf.map(function (x) {
      return '<a class="song" style="text-decoration:none;color:inherit" href="?r=' + esc(x.code) + '"><div class="t"><b>☕ ' + esc(x.name) + (x.mood ? ' <i class="badge">' + esc(x.mood) + '</i>' : '') + '</b><span>' +
        (x.now_title ? '🎶 ' + esc(x.now_title) : esc(x.intro || '')) + '</span></div></a>'; }).join(''); }
  }
  // ⭐ 시청자 화면: 내 별 · 별 구매 (2027-01-02)
  async function starRow() {
    var el = $('starR'); if (!el) return;
    var ss = await sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    if (!on) { el.innerHTML = '<span class="note" style="flex:1">' + esc(t('starLogin')) + '</span><a class="btn g s" href="../alias_auth.html?next=' + encodeURIComponent('dj/') + '">' + esc(t('login2')) + '</a>'; return; }
    var me = await rpc('radio_star_me'), n = (me && me.stars) || 0;
    el.innerHTML = '<span style="flex:1;font-weight:800">' + esc(t('myStars', { n: n.toLocaleString() })) + '</span>' +
      (shopOk() ? '<a class="btn s" href="shop.html?stars=1&back=' + encodeURIComponent('/dj/') + '">' + esc(t('buyStars')) + '</a>' : '');
  }
  // 💳 내 이용권 한 줄 (46)
  async function acct() {
    var el = $('acct'); if (!el) return;
    var ss = await sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    if (!on) { el.innerHTML = '<span class="note" style="flex:1">' + esc(t('acctNo')) + '</span><a class="btn g s" href="../alias_auth.html?next=' + encodeURIComponent('dj/') + '">' + esc(t('login2')) + '</a>'; return; }
    var me = await rpc('dj_me'); S.me = me;
    el.innerHTML = '<span style="flex:1;font-weight:800">' + esc(me && me.plan ? t('acct', { n: Number(me.ai_left || 0).toLocaleString(), d: new Date(me.dj_until || me.radio_until).toLocaleDateString(EN ? 'en-US' : 'ko-KR') }) : t('acctNone')) + '</span>' +
      '<button class="btn g s" id="crH">' + esc(t('creditB')) + '</button><a class="btn g s" href="shop.html">' + esc(t('shop')) + '</a>';
    if ($('crH')) $('crH').onclick = creditOpen;
  }
  // 방 만들기 (종류마다 묻는 것이 다름)
  function newRoom(mode, preName) {
    if (['me', 'group', 'cafe', 'onair'].indexOf(mode) < 0) mode = 'group';
    if (mode === 'me') return askNick(function () { create('me', '', {}); });
    var m = document.createElement('div'); m.className = 'modal';
    var f = '<div class="card"><h2>' + mt(mode, 0) + ' ' + esc(mt(mode, 1)) + '</h2>';
    if (mode === 'group') f += '<input class="in" id="nName" maxlength="40" placeholder="' + esc(t('roomName')) + '" value="' + esc(preName) + '"><b>' + esc(t('lockT')) + '</b><div class="seg">' +
      ['link', 'pin', 'approve'].map(function (k, i) { return '<label><input type="radio" name="lk" value="' + k + '"' + (i === 0 ? ' checked' : '') + '>' + esc(t('lk_' + k)) + '</label>'; }).join('') +
      '</div><input class="in" id="nPin" inputmode="numeric" maxlength="8" placeholder="' + esc(t('pinP')) + '" hidden>';
    if (mode === 'cafe') f += '<input class="in" id="nName" maxlength="40" placeholder="' + esc(t('roomName')) + '" value="' + esc(preName) + '"><input class="in" id="nIntro" maxlength="200" placeholder="' + esc(t('cafeIntro')) + '">' +
      '<input class="in" id="nDj" maxlength="20" placeholder="' + esc(t('djName')) + '"><input class="in" id="nMood" maxlength="40" placeholder="' + esc(t('mood')) + '">' +
      '<label class="sw"><input type="checkbox" id="nList" checked>' + esc(t('listCafe')) + '</label>';
    if (mode === 'onair') f += '<input class="in" id="nName" maxlength="40" placeholder="' + esc(t('showT')) + '" value="' + esc(preName) + '">' +
      '<label class="fl">' + esc(t('showAt')) + '<input class="in" type="datetime-local" id="nAt"></label><label class="fl">' + esc(t('closeAt')) + '<input class="in" type="datetime-local" id="nClose"></label>' +
      '<textarea class="in" id="nIntro" rows="3" maxlength="400" placeholder="' + esc(t('showIntro')) + '"></textarea><input class="in" id="nDj" maxlength="20" placeholder="' + esc(t('djName')) + '">' +
      '<label class="sw"><input type="checkbox" id="nList" checked>' + esc(t('listShow')) + '</label>';
    f += '<div class="row"><button class="btn" style="flex:2" id="nGo">' + esc(t('make')) + '</button><button class="btn g" style="flex:1" id="nX">' + esc(t('cancel')) + '</button></div></div>';
    m.innerHTML = f; document.body.appendChild(m);
    m.querySelectorAll('[name=lk]').forEach(function (r) { r.onchange = function () { $('nPin').hidden = r.value !== 'pin'; }; });
    if ($('nAt')) { var d = new Date(Date.now() + 86400e3); d.setHours(21, 0, 0, 0); $('nAt').value = localInput(d.toISOString()); }
    $('nX').onclick = function () { m.remove(); };
    $('nGo').onclick = function () {
      var o = {};
      if (mode === 'group') { var lk = m.querySelector('[name=lk]:checked').value; o.lock_kind = lk; if (lk === 'pin') { if (!/^[0-9]{4,8}$/.test($('nPin').value)) return toast(t('pinForm')); o.pin = $('nPin').value; } }
      if (mode === 'cafe') { o.intro = $('nIntro').value; o.dj_name = $('nDj').value; o.mood = $('nMood').value; o.listed = $('nList').checked; }
      if (mode === 'onair') {
        if (!$('nAt').value) return toast(t('needTime'));
        o.on_air_at = new Date($('nAt').value).toISOString(); if ($('nClose').value) o.req_close_at = new Date($('nClose').value).toISOString();
        o.intro = $('nIntro').value; o.dj_name = $('nDj').value; o.listed = $('nList').checked;
      }
      askNick(function () { $('nGo').disabled = true; create(mode, $('nName').value, o).then(function (ok) { if (!ok && $('nGo')) $('nGo').disabled = false; }); });
    };
  }
  async function create(mode, name, opts) {
    opts = Object.assign({ lang: LANGF }, opts || {});   // 🌍 AI DJ 진행 언어 = 지금 화면 언어
    var x = await rpc('dj_room_create', { p_name: name, p_guest: guest, p_nick: nick, p_src: P.get('src') || 'dj', p_mode: mode, p_opts: opts });
    if (x && x.error === 'login') { location.href = '../alias_auth.html?next=' + encodeURIComponent('dj/?new=' + mode); return false; }
    if (x && x.error === 'need_plan') { if (shopOk()) { toast(t('needPlan')); setTimeout(function () { location.href = 'shop.html'; }, 900); } else toast(t('needPlan') + ' · ' + t('noBuyHere'), 4000); return false; }
    if (!x || !x.ok) { toast(x && x.error === 'pin_form' ? t('pinForm') : x && x.error === 'need_time' ? t('needTime') : x && x.error === 'too_many' ? t('e_too_many') : t('e_fail')); return false; }
    location.href = '?r=' + x.code; return true;
  }

  /* ───────── 방: 읽기 ───────── */
  async function state() {
    var d = await rpc('dj_state', { p_code: code, p_guest: guest });
    if (!d) return null;
    if (d.ok) {
      S.off = new Date(d.now).getTime() - Date.now();
      var prev = S.room ? S.room.now_id : undefined, prevAir = S.room && S.room.onair_state;
      if (d.owner && role() !== 'listen' && d.room && (d.room.mode === 'cafe' || d.room.mode === 'onair')) creditPoll();
      S.room = d.room; S.queue = d.queue || []; S.memos = d.memos || []; S.pin = d.memo_pin || null; S.dmUnread = d.dm_unread || 0; S.members = d.members || []; S.owner = !!d.owner; S.joined = !!d.joined;
      if (S.built) {
        if (prevAir !== S.room.onair_state) { build(); if (!S.player) loadYT(); }
        else drawAll();
        if (S.room.now_id !== prev) { S.hist = null; intro(); }
        if (EMB && EMB.onState) { try { EMB.onState(S.room); } catch (e) {} }
        sync(S.room.now_id !== prev);
      }
    }
    return d;
  }
  function gate(d) {   // 들어갈 수 없을 때 화면
    var e = d && d.error, nm = d && d.name ? '<h2>' + esc(d.name) + '</h2>' : '';
    if (e === 'pin' || e === 'pin_wrong' || e === 'pin_lock') {
      $('app').innerHTML = '<div class="top"><a class="pill" href="./" style="text-decoration:none">‹</a></div><div class="card">' + nm + '<h2>' + esc(t('pinT')) + '</h2>' +
        '<input class="in" id="pIn" inputmode="numeric" maxlength="8" autocomplete="off"><button class="btn" id="pGo">' + esc(t('go')) + '</button><p class="note" id="pMsg"></p></div>';
      var go = function () { askNick(async function () {
        var j = await rpc('dj_join', { p_code: code, p_guest: guest, p_nick: nick, p_pin: $('pIn').value.trim() });
        if (j && j.ok) return enter();
        $('pMsg').textContent = j && j.error === 'pin_lock' ? t('pinLock') : t('pinWrong');
      }); };
      $('pGo').onclick = go; $('pIn').onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
      return;
    }
    if (e === 'join' || e === 'wait') {
      $('app').innerHTML = '<div class="top"><a class="pill" href="./" style="text-decoration:none">‹</a></div><div class="card">' + nm +
        (e === 'wait' ? '<h2>' + esc(t('waitT')) + '</h2><p class="note">' + esc(t('waitS')) + '</p>' : '<button class="btn" id="kn">' + esc(t('knock')) + '</button>') + '</div>';
      if ($('kn')) $('kn').onclick = function () { askNick(async function () { var j = await rpc('dj_join', { p_code: code, p_guest: guest, p_nick: nick }); if (j && j.ok) enter(); else gate({ error: 'wait', name: d.name }); }); };
      if (e === 'wait') { clearTimeout(S.gw); S.gw = setTimeout(enter, 6000); }
      return;
    }
    if (e === 'expired') {
      $('app').innerHTML = '<div class="top"><a class="pill" href="./" style="text-decoration:none">‹</a></div><div class="card">' + nm + '<p>' + esc(d.owner ? t('expiredMine') : t('e_expired')) + '</p>' +
        (d.owner && shopOk() ? '<a class="btn" href="shop.html">' + esc(t('shop')) + '</a>' : '') + '<a class="btn g" href="./">' + esc(t('back')) + '</a></div>';
      return;
    }
    $('app').innerHTML = '<div class="card"><p>' + esc(t('e_' + (e || 'fail'))) + '</p><a class="btn g" href="./">' + esc(t('back')) + '</a></div>';
  }
  async function enter() {
    var d = await state();
    if (!d || !d.ok) {
      // 허락 방식 방에 처음 온 손님: 바로 「들어가기 요청」
      if (d && d.error === 'join') return gate(d);
      return gate(d || { error: 'fail' });
    }
    if (!EMB) rememberRoom(S.room);
    build(); S.built = true; loadYT(); intro(); listen();
    if (!S.joined && S.room.mode !== 'me') askNick(function () { rpc('dj_join', { p_code: code, p_guest: guest, p_nick: nick }); });
  }

  /* ───────── 방: 화면 ───────── */
  function isOwner() { return S.owner; }
  function mode() { return S.room.mode; }
  function airState() { return S.room.mode === 'onair' ? S.room.onair_state : 'live'; }
  function tabsFor() {
    var m = mode(), o = isOwner();
    if (m === 'onair') return o ? ['in', 'order', 'h'] : ['mine', 'order', 'h'];
    if (m === 'station') return o ? ['in', 'order', 'h'] : ['order', 'mine', 'h'];
    if (m === 'me') return ['q', 'h', 'p'];
    if (m === 'cafe') return ['q', 'h', 'p'];   // 💬 한마디는 플레이어 아래 실시간 채팅창으로 (55)
    return o ? ['q', 'h', 'mem'] : ['q', 'h', 'p'];
  }
  function build() {
    var r = S.room, m = r.mode, air = airState(), hasPlayer = m !== 'onair' || air === 'live';
    var tabs = tabsFor(); if (tabs.indexOf(S.tab) < 0) S.tab = tabs[0];
    if (S.player && S.player.destroy) { try { S.player.destroy(); } catch (e) {} } S.player = null; S.ytReady = false; S.loaded = null;
    $('app').innerHTML = (EMB ? '<div id="lst" hidden></div><span id="rnm" hidden></span>' :
      '<div class="top"><a class="pill" href="./" style="text-decoration:none">‹</a><div style="min-width:0;flex:1"><div class="logo" style="font-size:17px">' + mt(m, 0) + ' <span id="rnm" style="color:inherit"></span>' +
        (m === 'onair' && air === 'live' ? ' <i class="badge live">' + esc(t('onAirNow')) + '</i>' : '') + '</div><div class="note" id="lst"></div></div>' +
        (isOwner() && m !== 'station' ? '<a class="pill pcOnly" href="booth.html?r=' + esc(code) + '" style="text-decoration:none">🖥 ' + esc(t('booth')) + '</a>' : '') +
        (m !== 'me' ? '<button class="pill" id="shr">' + esc(t('share')) + '</button>' : '') + '</div>') +
      (m === 'cafe' || (m === 'onair' && air !== 'before') ? '<div class="card" id="about"></div>' : '') +
      (m === 'onair' && air === 'before' ? '<div class="card poster" id="poster"></div>' : '') +
      (m === 'onair' && air === 'ended' ? '<div class="card"><h2>' + esc(t('ended')) + '</h2></div>' : '') +
      (hasPlayer ? '<div class="player" id="plr"><div id="yt"></div><div class="trk" id="trk" hidden></div><div class="empty" id="emp" hidden></div><button class="tap" id="tap"' + (S.started ? ' hidden' : '') + '><span>' +
        esc(m === 'me' ? t('tapStartMe') : t('tapStart')) + '</span><span style="font-size:13px;font-weight:600;opacity:.85">' + esc(t('tapSub')) + '</span></button></div>' +
        '<div class="saying" id="say" hidden></div><div class="card now" id="now"></div>' : '') +
      (air !== 'ended' ? '<div class="card"><h2>' + esc(m === 'onair' && !isOwner() ? t('reqTair') : m === 'me' ? t('reqTme') : t('reqT')) + '</h2><div class="row" style="flex-wrap:nowrap"><button class="mic" id="mic" aria-label="mic">🎙</button>' +
        '<div style="flex:1;display:flex;flex-direction:column;gap:6px"><input class="in" id="rq" maxlength="200" placeholder="' + esc(t('reqP')) + '"><button class="btn s" id="fd">' + esc(t('find')) + '</button></div></div>' +
        '<p class="note" id="rqMsg">' + esc(m === 'onair' && !isOwner() ? t('reqHintAir') : t('reqHint')) + '</p><div id="res" style="display:flex;flex-direction:column;gap:8px"></div></div>' : '') +
      ((m === 'cafe' || m === 'group' || m === 'onair') && P.get('booth') !== '1' ? '<div class="card" id="chatC"></div>' : '') +   // 🖥 DJ 부스(booth.html) 왼쪽 칸에서는 채팅을 오른쪽 칸에 따로 보여 줌
      '<div class="tabs">' + tabs.map(function (k) { return '<button class="btn g s" data-tab="' + k + '">' + esc(t(k === 'm' && m === 'group' ? 't_mg' : 't_' + k)) + '</button>'; }).join('') + '</div>' +
      '<div class="card" id="tabBody"></div>' +
      (hasPlayer ? '<label class="sw"><input type="checkbox" id="vOn"' + (S.voiceOn ? ' checked' : '') + '>' + esc(t('djVoice')) + '</label>' : '') +
      (isOwner() && m !== 'station' ? '<div class="card" id="setC"></div>' : '') +
      '<p class="note">' + esc(t('rules')) + (m === 'cafe' || m === 'onair' ? ' <button class="lnk" id="rpRoom">' + esc(t('reportRoom')) + '</button>' : '') + '</p>';
    if ($('shr')) $('shr').onclick = share;
    if ($('tap')) $('tap').onclick = function () { S.started = true; $('tap').hidden = true; S.loaded = null; keepAwake(true); sync(true); };
    if ($('fd')) { $('fd').onclick = function () { find({ say: $('rq').value }); }; $('rq').onkeydown = function (e) { if (e.key === 'Enter') find({ say: $('rq').value }); }; $('mic').onclick = mic; }
    if ($('vOn')) $('vOn').onchange = function () { S.voiceOn = this.checked; LS.set('dj_voice', this.checked ? '1' : '0'); if (!this.checked && S.audio) { S.audio.pause(); hideSay(); } };
    if ($('rpRoom')) $('rpRoom').onclick = function () { ask(t('reportRoom') + '?', async function () { await rpc('dj_report', { p_code: code, p_guest: guest, p_kind: 'room', p_target: null }); toast(t('reported')); }); };
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.tab; drawTab(); }; });
    if (isOwner() && m !== 'station') drawSet();
    if (hasPlayer && window.YT && YT.Player) onYT();
    drawAll();
    if (EMB && EMB.onBuild) { try { EMB.onBuild(); } catch (e) {} }
  }
  function drawAll() { drawHead(); drawNow(); drawTab(); }
  function drawHead() {
    var r = S.room; if ($('rnm')) $('rnm').textContent = r.name;
    if ($('lst')) $('lst').textContent = (mode() === 'me' ? mt('me', 1) : t('listeners', { n: S.listeners })) + (isOwner() && mode() !== 'me' ? ' · ' + t('owner') : '');
    if ($('about')) $('about').innerHTML = '<b>' + esc(r.dj_name ? '🎙 ' + r.dj_name : r.name) + (r.mood ? ' <i class="badge">' + esc(r.mood) + '</i>' : '') + '</b>' + (r.intro ? '<p class="note" style="white-space:pre-wrap">' + esc(r.intro) + '</p>' : '');
    if ($('poster') && !$('cd')) {
      $('poster').innerHTML = '<span class="badge" style="background:rgba(255,255,255,.18);color:#fff">📻 ' + esc(mt('onair', 1)) + '</span><h1>' + esc(r.name) + '</h1>' +
        '<b>' + esc(fmtT(r.on_air_at)) + (r.dj_name ? ' · 🎙 ' + esc(r.dj_name) : '') + '</b>' + (r.intro ? '<p>' + esc(r.intro) + '</p>' : '') +
        '<div><span style="opacity:.8;font-size:14px">' + esc(t('toAir')) + '</span><div class="count" id="cd"></div></div>' +
        (r.req_close_at ? '<span style="opacity:.85">' + esc(t('closesAt', { t: fmtT(r.req_close_at) })) + '</span>' : '') +
        '<div class="row"><button class="btn g s" id="icsB">' + esc(t('ics')) + '</button>' + (isOwner() ? '<button class="btn s" id="goAir" style="background:#DC2626">' + esc(t('startNow')) + '</button>' : '') + '</div>';
      $('icsB').onclick = ics; if ($('goAir')) $('goAir').onclick = function () { ask(t('startNow') + '?', async function () { S.started = true; await rpc('dj_onair', { p_code: code, p_guest: guest, p_start: true }); refresh(); }); };
      tick();
    }
  }
  function tick() {
    clearTimeout(S.cdT); if (!$('cd') || !S.room.on_air_at) return;
    var s = Math.max(0, Math.floor((new Date(S.room.on_air_at).getTime() - Date.now() - S.off) / 1000));
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60, p = function (n) { return String(n).padStart(2, '0'); };
    $('cd').textContent = (d ? d + (EN ? 'd ' : '일 ') : '') + p(h) + ':' + p(mi) + ':' + p(se);
    if (s === 0) { setTimeout(refresh, 4000); setTimeout(refresh, 30000); return; }
    S.cdT = setTimeout(tick, 1000);
  }
  function drawNow() {
    var r = S.room, el = $('now'); if (!el) return;
    if (!r.now_video) { el.innerHTML = '<span class="note">' + t('nothing') + '</span>'; if ($('emp')) { $('emp').innerHTML = t('nothing'); $('emp').hidden = false; } return; }
    if ($('emp')) $('emp').hidden = true;
    var cur = S.queue.find(function (x) { return x.id === r.now_id; }) || {};
    var votes = r.skip_for === r.now_id ? r.skip_n || 0 : 0, need = Math.max(2, Math.ceil(S.listeners / 2)), canSkip = isOwner() || cur.auto;
    el.innerHTML = '<b>🎶 ' + esc(r.now_title) + '</b><span class="by">' + (cur.auto ? esc(t('bg')) : esc(t('reqBy', { n: r.now_by || '' }))) + '</span>' +
      (r.now_note ? '<span class="saying">💌 ' + esc(r.now_note) + '</span>' : '') +
      (r.now_card ? (r.now_card.kind === 'image' ? '<img class="pcard" alt="" src="' + esc(r.now_card.url) + '">' : '<div class="pcard txt">' + esc(r.now_card.text || '') + '<i>— ' + esc(r.now_card.nick || '') + '</i></div>') : '') +
      '<div class="row">' + (isOwner() ? '<button class="btn g s" id="pz">' + esc(r.paused_pos != null ? t('resume') : t('pause')) + '</button>' : '') +
        (mode() === 'onair' && !isOwner() ? '' : '<button class="btn g s" id="sk">' + esc(canSkip ? t('skip') : t('skipV', { v: votes, n: need })) + '</button>') +
        '<button class="btn g s" id="sv">' + esc(t('save')) + '</button>' +
        (mode() !== 'me' ? '<button class="btn g s" id="so">' + esc(S.solo ? t('together') : t('solo')) + '</button>' : '') + '</div>';
    if ($('sk')) $('sk').onclick = async function () { this.disabled = true; await rpc('dj_skip', { p_code: code, p_guest: guest, p_listeners: S.listeners }); refresh(); };
    if ($('pz')) $('pz').onclick = async function () { await rpc('dj_pause', { p_code: code, p_guest: guest, p_pause: S.room.paused_pos == null }); refresh(); };
    $('sv').onclick = function () { saveSongs([{ video_id: r.now_video, title: r.now_title, channel: cur.channel, thumb: cur.thumb, dur: cur.dur }]); };
    if ($('so')) $('so').onclick = function () { S.solo = !S.solo; drawNow(); if (!S.solo) sync(true); };
  }
  function songRow(x, acts, extra) {
    var isT = x.src === 'track' || String(x.video_id || '').indexOf('tr:') === 0;
    return '<div class="song">' + (isT && !x.thumb ? '<span class="tthumb">🎤</span>' : '<img loading="lazy" alt="" src="' + esc(x.thumb || ('https://i.ytimg.com/vi/' + x.video_id + '/mqdefault.jpg')) + '">') + '<div class="t"><b>' + esc(x.title) + '</b><span>' +
      (x.kind && kindL(x.kind) ? '<i class="tag">' + esc(kindL(x.kind)) + '</i>' : '') + (x.auto ? esc(t('bg')) : esc(x.channel || '') + (x.nick ? ' · ' + esc(t('reqBy', { n: x.nick })) : '')) +
      (x.n_also ? esc(t('with', { n: x.n_also })) : '') + (x.dur ? ' · ' + Math.floor(x.dur / 60) + ':' + String(x.dur % 60).padStart(2, '0') : '') +
      '</span>' + (x.note ? '<span style="display:block;color:var(--pd);font-size:13px">💌 ' + esc(x.note) + '</span>' : '') + (extra || '') + '</div><div class="acts">' + (acts || '') + '</div></div>';
  }
  /* 💬 실시간 채팅 (한마디) + 💌 방장에게 1:1 — 55 */
  function drawChat() {
    var el = $('chatC'); if (!el) return;
    var own = isOwner();
    if (!$('ctBox')) {
      el.innerHTML = '<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">' + esc(t('chatT')) + '</h2><span class="row" style="gap:6px;flex-wrap:nowrap">' + (own ? (role() === 'listen' ? '' : '<button class="pill" id="crB">' + esc(t('creditB')) + '</button>') : (mode() === 'cafe' || mode() === 'onair') ? '<button class="pill" id="chB">' + esc(t('cheerB')) + '</button>' : '') +
          '<button class="pill" id="dmB">' + esc(own ? t('dmBox') : t('dmBtn')) + ' <b id="dmN"></b></button></span></div>' +
        '<div id="ctPin"></div><div id="ctBox" style="height:230px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:8px 2px;margin:8px 0;border-top:1px solid rgba(0,0,0,.08);border-bottom:1px solid rgba(0,0,0,.08)"></div>' +
        '<div class="row" style="flex-wrap:nowrap"><input class="in" id="ctIn" maxlength="150" placeholder="' + esc(t('chatP')) + '" style="flex:1;min-width:0"><button class="btn s" id="ctGo">' + esc(t('memoGo')) + '</button></div>' +
        '<p class="note" style="margin:6px 0 0">' + esc(t('chatHint')) + '</p>' + ((mode() === 'cafe' || mode() === 'onair') ? '<p class="note" style="margin:4px 0 0">' + esc(own ? t('noDiscrimHost') : t('noDiscrim')) + '</p>' : '');
      var post = function () { askNick(async function () { var v = $('ctIn').value.trim(); if (!v) return;
        var x = await rpc('dj_memo_add', { p_code: code, p_guest: guest, p_nick: nick, p_text: v });
        if (x && x.ok) { $('ctIn').value = ''; refresh(); } else toast(t('e_' + ((x && x.error) || 'fail'))); }); };
      $('ctGo').onclick = post; $('ctIn').onkeydown = function (e) { if (e.key === 'Enter') post(); };
      $('dmB').onclick = function () { own ? dmInbox() : dmOpen(); };
      if ($('chB')) $('chB').onclick = cheerOpen; if ($('crB')) $('crB').onclick = creditOpen;
      $('ctBox').addEventListener('click', async function (e) {
        var b = e.target.closest('[data-ca]'); if (!b) return; var a = b.dataset.ca, id = +b.dataset.id;
        if (a === 'rp') return ask(t('report') + '?', async function () { await rpc('dj_report', { p_code: code, p_guest: guest, p_kind: 'memo', p_target: String(id) }); toast(t('reported')); });
        if (a === 'del') await rpc('dj_memo_del', { p_code: code, p_guest: guest, p_id: id });
        else await rpc('dj_memo_mod', { p_code: code, p_guest: guest, p: { act: a, id: id } });
        refresh();
      });
    }
    var box = $('ctBox'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40, M = (S.memos || []).slice().reverse();
    var sig = M.map(function (x) { return x.id; }).join(',') + '|' + (S.pin ? S.pin.id : '');
    if (sig !== S.chatSig) {
      S.chatSig = sig;
      box.innerHTML = M.length ? M.map(function (x) {
        var acts = own ? '<button class="lnk" data-ca="pin" data-id="' + x.id + '" title="📌">📌</button><button class="lnk" data-ca="del" data-id="' + x.id + '" title="🙈">🙈</button>' + (x.mine ? '' : '<button class="lnk" data-ca="ban" data-id="' + x.id + '" title="🚫">🚫</button>')
          : x.mine ? '<button class="lnk" data-ca="del" data-id="' + x.id + '">' + esc(t('del')) + '</button>' : '<button class="lnk" data-ca="rp" data-id="' + x.id + '" style="opacity:.5">🚩</button>';
        return '<div style="font-size:14px;line-height:1.45;word-break:break-word"><b style="color:var(--p)">' + esc(x.nick) + '</b> ' + esc(x.text) + ' <span style="font-size:11px;white-space:nowrap">' + acts + '</span></div>'; }).join('')
        : '<p class="note" style="margin:auto">' + esc(t('memoEmpty')) + '</p>';
      if (atEnd || !S.chatScrolled) { box.scrollTop = box.scrollHeight; S.chatScrolled = true; }
      $('ctPin').innerHTML = S.pin ? '<div style="margin-top:8px;padding:10px 12px;border-radius:12px;background:linear-gradient(135deg,var(--p),#db2777);color:#fff;font-weight:700">📌 ' + esc(S.pin.nick) + ' · ' + esc(S.pin.text) +
        (own ? ' <button class="lnk" id="unpin" style="color:#fff;opacity:.8">✕</button>' : '') + '</div>' : '';
      if ($('unpin')) $('unpin').onclick = async function () { await rpc('dj_memo_mod', { p_code: code, p_guest: guest, p: { act: 'unpin' } }); refresh(); };
    }
    if (own) $('dmN').textContent = S.dmUnread ? '· ' + S.dmUnread : '';
    else if (!S.dmChk || Date.now() - S.dmChk > 20000) { S.dmChk = Date.now(); dmUnreadMe(); }
  }
  // ⭐ DJ 응원 · 💰 응원 적립금 (2027-01-01, SQL 58) — 별 1개 = 55원 적립 · 이용권 · AI 보충권으로만 바꿈 · 응원 안 해도 차별 없음
  async function cheerOpen() {
    var ss = await sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    if (!on) { var m0 = dmModal('<h2>' + esc(t('cheerT')) + '</h2><p class="note">' + esc(t('noDiscrim')) + '</p><p class="note">' + esc(t('cheerLogin')) + '</p><a class="btn" href="../alias_auth.html?next=' + encodeURIComponent('dj/?r=' + code) + '">' + esc(t('login2')) + '</a><button class="btn g" data-x>' + esc(t('cancel')) + '</button>');
      m0.querySelector('[data-x]').onclick = function () { m0.remove(); }; return; }
    var me = await rpc('radio_star_me'), n = (me && me.stars) || 0;
    var buy = shopOk() ? '<a class="btn g s" href="shop.html?stars=1&back=' + encodeURIComponent('/dj/?r=' + code) + '">' + esc(t('buyStars')) + '</a>' : '';
    var m = dmModal('<h2>' + esc(t('cheerT')) + '</h2><p class="note">' + esc(t('noDiscrim')) + '</p><p class="note">' + esc(t('cheerNote')) + '</p><p style="font-weight:800;margin:4px 0">' + esc(t('myStars', { n: n.toLocaleString() })) + ' ' + buy + '</p>' +
      '<div class="row">' + [10, 50, 100].map(function (k) { return '<button class="btn s' + (n < k ? ' g' : '') + '" data-st="' + k + '"' + (n < k ? ' disabled' : '') + '>⭐ ' + k + '</button>'; }).join('') + '</div>' +
      '<input class="in" id="chM" maxlength="60" placeholder="' + esc(t('cheerMsg')) + '"><button class="btn g" data-x>' + esc(t('cancel')) + '</button>');
    m.querySelector('[data-x]').onclick = function () { m.remove(); };
    m.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { askNick(async function () {
      var x = await rpc('dj_star_send', { p_code: code, p_guest: guest, p_stars: +b.dataset.st, p_nick: nick, p_message: $('chM').value.trim() || null });
      if (x && x.ok) { m.remove(); toast(t('cheerSent')); refresh(); }
      else toast(x && x.error === 'no_stars' ? t('noStars') : x && x.error === 'self' ? t('selfCheer') : x && x.error === 'money_link' ? t('moneyLink') : t('e_fail'));
    }); }; });
  }
  var CREDIT_ITEMS = [['dj_ai_300', 3300, 'ai', 300], ['dj_ai_500', 4400, 'ai', 500], ['dj_ai_1000', 7700, 'ai', 1000], ['dj_pass_250', 5500, 'pass', 250], ['dj_pass_600', 9900, 'pass', 600], ['dj_pass_1000', 13200, 'pass', 1000], ['dj_pass_2000', 22000, 'pass', 2000]];
  function creditName(x) { if (!x) return ''; return x[2] === 'ai' ? (EN ? 'AI top-up ' + x[3] : 'AI 보충권 ' + x[3].toLocaleString() + '회') : (EN ? 'DJ pass 1 year · AI ' + x[3] : 'DJ 이용권 1년 · AI ' + x[3].toLocaleString() + '회'); }
  async function creditOpen() {
    var d = await rpc('dj_credit_me'); if (!d || !d.ok) { toast(t('e_fail')); return; }
    var kl = { star: t('cl_star'), use: t('cl_use'), expire: t('cl_expire') }, W = EN ? ' KRW' : '원';
    var m = dmModal('<h2>' + esc(t('creditT')) + '</h2><p style="font-size:22px;font-weight:900;margin:4px 0">' + esc(t('creditBal', { n: Number(d.bal).toLocaleString() })) + '</p>' +
      (d.exp_at && d.bal > 0 ? '<p class="note">' + esc(t('creditExp', { d: new Date(d.exp_at).toLocaleDateString(EN ? 'en-US' : 'ko-KR') })) + '</p>' : '') +
      '<p style="font-weight:700;margin:6px 0">' + esc(t('hostPromo')) + '</p><p class="note">' + esc(t('creditRule')) + '</p><p class="note">' + esc(t('noDiscrimHost')) + '</p><h3 style="margin:10px 0 4px">' + esc(t('creditUse')) + '</h3>' +
      CREDIT_ITEMS.map(function (x) { var ok = d.bal >= x[1]; return '<div class="song"><div class="t"><b>' + esc(creditName(x)) + '</b><span>' + x[1].toLocaleString() + W + '</span></div><div class="acts"><button class="btn s' + (ok ? '' : ' g') + '" data-cu="' + x[0] + '"' + (ok ? '' : ' disabled') + '>' + esc(t('creditGo')) + '</button></div></div>'; }).join('') +
      (d.log.length ? '<h3 style="margin:10px 0 4px">' + esc(t('creditLog')) + '</h3><div style="max-height:180px;overflow-y:auto;font-size:13px">' + d.log.map(function (z) {
        return '<div style="padding:4px 0;border-bottom:1px solid rgba(0,0,0,.06)">' + esc(kl[z.kind] || z.kind) + ' ' + (z.amount > 0 ? '+' : '') + Number(z.amount).toLocaleString() + W +
          (z.kind === 'star' ? ' · ' + esc(z.nick || '') + ' ⭐' + z.stars : '') + (z.kind === 'use' ? ' · ' + esc(creditName(CREDIT_ITEMS.find(function (x) { return x[0] === z.sku; }))) : '') +
          ' <span class="note">' + esc(fmtT(z.at)) + '</span></div>'; }).join('') + '</div>' : '') +
      '<button class="btn g" data-x>' + esc(t('cancel')) + '</button>');
    m.querySelector('[data-x]').onclick = function () { m.remove(); };
    m.querySelectorAll('[data-cu]').forEach(function (b) { b.onclick = function () {
      var x = CREDIT_ITEMS.find(function (y) { return y[0] === b.dataset.cu; });
      ask(t('creditAsk', { p: x[1].toLocaleString(), n: creditName(x) }), async function () {
        var r = await rpc('dj_credit_use', { p_sku: x[0] });
        if (r && r.ok) { m.remove(); toast(t('creditDone', { p: x[1].toLocaleString(), n: creditName(x), b: Number(r.bal).toLocaleString() }), 5000); acct(); refresh(); }
        else toast(r && r.error === 'short' ? t('creditShort') : t('e_fail'));
      }); }; });
  }
  // 방장: 응원이 들어오면 팝업으로 알림 — 20초마다 확인
  var CR_T = 0;
  async function creditPoll() {
    if (Date.now() - CR_T < 20000 || document.querySelector('.modal')) return; CR_T = Date.now();
    var d = await rpc('dj_credit_me'); if (!d || !d.ok || !d.new || !d.new.length) return;
    var last = d.new[d.new.length - 1];
    var m = dmModal('<h2>' + esc(t('creditT')) + '</h2>' + d.new.slice(-5).map(function (z) {
        return '<p style="font-weight:800;margin:6px 0">' + esc(t('creditNew', { who: z.nick || '', s: z.stars, w: Number(z.amount).toLocaleString() })) + (z.message ? '<br><span class="note">“' + esc(z.message) + '”</span>' : '') + '</p>'; }).join('') +
      '<p class="note">' + esc(t('creditNow', { n: Number(d.bal).toLocaleString() })) + '</p><div class="row"><button class="btn s" data-o>' + esc(t('creditB')) + '</button><button class="btn g s" data-x>' + esc(t('cancel')) + '</button></div>');
    rpc('dj_credit_seen', { p_id: last.id });
    m.querySelector('[data-x]').onclick = function () { m.remove(); };
    m.querySelector('[data-o]').onclick = function () { m.remove(); creditOpen(); };
  }
  function dmModal(html) { var m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<div class="card" style="width:min(520px,100%)">' + html + '</div>'; document.body.appendChild(m); return m; }
  function bubbles(list, mineIsHost) {
    return list.map(function (x) { var me = mineIsHost ? x.host : !x.host;
      return '<div style="align-self:' + (me ? 'flex-end' : 'flex-start') + ';max-width:80%;padding:8px 12px;border-radius:14px;background:' + (me ? 'var(--p)' : 'rgba(124,58,237,.1)') + ';color:' + (me ? '#fff' : 'inherit') + '">' + esc(x.text) + '</div>'; }).join('');
  }
  async function dmOpen() {
    var ss = await sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    if (!on) { var m0 = dmModal('<h2>' + esc(t('dmBtn')) + '</h2><p class="note">' + esc(t('dmNote')) + ' ' + esc(t('dmLogin')) + '</p><a class="btn" href="../alias_auth.html?next=' + encodeURIComponent('dj/?r=' + code) + '">' + esc(t('login')) + '</a><button class="btn g s" data-x>✕</button>');
      m0.querySelector('[data-x]').onclick = function () { m0.remove(); }; return; }
    var m = dmModal('<h2>' + esc(t('dmBtn')) + '</h2><p class="note">' + esc(t('dmNote')) + '</p><div id="dmL" style="height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:6px 0"></div>' +
      '<div class="row" style="flex-wrap:nowrap"><input class="in" id="dmT" maxlength="500" placeholder="' + esc(t('dmP')) + '" style="flex:1;min-width:0"><button class="btn s" id="dmG">' + esc(t('memoGo')) + '</button></div><button class="btn g s" data-x>✕</button>');
    var tm, load = async function () { var d = await rpc('dj_dm_mine', { p_code: code }); if (!d || !d.ok || !$('dmL')) return;
      $('dmL').innerHTML = d.msgs.length ? bubbles(d.msgs, false) : '<p class="note">' + esc(t('dmFirst')) + '</p>'; $('dmL').scrollTop = $('dmL').scrollHeight; dmUnreadMe(); };
    var send = function () { askNick(async function () { var v = $('dmT').value.trim(); if (!v) return; var x = await rpc('dj_dm_send', { p_code: code, p_guest: guest, p_nick: nick, p_text: v });
      if (x && x.ok) { $('dmT').value = ''; load(); } else toast(t('e_' + ((x && x.error) || 'fail'))); }); };
    $('dmG').onclick = send; $('dmT').onkeydown = function (e) { if (e.key === 'Enter') send(); };
    m.querySelector('[data-x]').onclick = function () { clearInterval(tm); m.remove(); };
    load(); tm = setInterval(load, 5000);
  }
  async function dmUnreadMe() {
    if (isOwner() || !$('dmN')) return;
    try { var ss = await sb.auth.getSession(); if (!ss || !ss.data || !ss.data.session) return; var n = await rpc('dj_dm_unread', { p_code: code }); $('dmN').textContent = n ? '· ' + n : ''; } catch (e) {}
  }
  async function dmInbox(th) {
    var m = dmModal('<div id="dmH"></div><button class="btn g s" data-x>✕</button>'), tm;
    m.querySelector('[data-x]').onclick = function () { clearInterval(tm); m.remove(); refresh(); };
    var list = async function () {
      clearInterval(tm);
      var d = await rpc('dj_dm_inbox', { p_code: code, p_guest: guest }); if (!d || !d.ok) return;
      $('dmH').innerHTML = '<h2>' + esc(t('dmBox')) + '</h2><p class="note">' + esc(t('dmHostNote')) + ' ' + esc(t('dmNote')) + '</p>' + (d.threads.length ? d.threads.map(function (x) {
        return '<div class="song" data-th="' + x.listener + '" style="cursor:pointer"><span class="tthumb">' + (x.blocked ? '🚫' : '💌') + '</span><div class="t"><b>' + esc(x.nick) + (x.unread ? ' <i class="badge live">' + x.unread + '</i>' : '') + '</b><span>' + esc((x.last || '').slice(0, 60)) + '</span></div></div>'; }).join('')
        : '<p class="note">' + esc(t('dmNone')) + '</p>');
      $('dmH').querySelectorAll('[data-th]').forEach(function (b) { b.onclick = function () { thread(b.dataset.th); }; });
    };
    var thread = async function (lid) {
      $('dmH').innerHTML = '<div class="row" style="justify-content:space-between"><button class="btn g s" id="dtB">‹ ' + esc(t('back')) + '</button><button class="lnk" id="dtK">🚫 ' + esc(t('block')) + '</button></div>' +
        '<div id="dtL" style="height:300px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:6px 0"></div><div class="row" style="flex-wrap:nowrap"><input class="in" id="dtT" maxlength="500" placeholder="' + esc(t('reply')) + '" style="flex:1;min-width:0"><button class="btn s" id="dtG">' + esc(t('memoGo')) + '</button></div>';
      var load = async function () { var d = await rpc('dj_dm_thread', { p_code: code, p_guest: guest, p_listener: lid }); if (!d || !d.ok || !$('dtL')) return; $('dtL').innerHTML = bubbles(d.msgs, true); $('dtL').scrollTop = $('dtL').scrollHeight; };
      $('dtB').onclick = list;
      $('dtK').onclick = async function () { await rpc('dj_dm_block_set', { p_code: code, p_guest: guest, p_listener: lid, p_on: true }); toast(t('block') + ' ✓'); list(); };
      var send = async function () { var v = $('dtT').value.trim(); if (!v) return; var x = await rpc('dj_dm_reply', { p_code: code, p_guest: guest, p_listener: lid, p_text: v });
        if (x && x.ok) { $('dtT').value = ''; load(); } else toast(t('e_' + ((x && x.error) || 'fail'))); };
      $('dtG').onclick = send; $('dtT').onkeydown = function (e) { if (e.key === 'Enter') send(); };
      load(); tm = setInterval(load, 5000);
    };
    th ? thread(th) : list();
  }

  async function drawTab() {
    drawChat();
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === S.tab); });
    var el = $('tabBody'); if (!el) return;
    var k = S.tab, Q = S.queue;
    if (k === 'm' && el.contains(document.activeElement) && document.activeElement.id === 'mmIn') return;   // 쓰는 중에는 다시 그리지 않음
    if (k === 'q' || k === 'order') {
      var W = Q.filter(function (x) { return x.status === 'wait'; }), air = mode() === 'onair';
      el.innerHTML = W.length ? W.map(function (x, i) {
        var a = '';
        if (air && isOwner()) a = '<button class="btn g s" data-mv="' + x.id + ':-1"' + (i === 0 ? ' disabled' : '') + '>▲</button><button class="btn g s" data-mv="' + x.id + ':1"' + (i === W.length - 1 ? ' disabled' : '') + '>▼</button><button class="btn g s" data-np="' + x.id + '">' + esc(t('remove')) + '</button>';
        else if (!air) a = (x.mine || x.auto ? '' : '<button class="btn g s" data-me="' + x.id + '">' + esc(t('me2')) + '</button>') + (x.mine || isOwner() ? '<button class="btn g s" data-rm="' + x.id + '">' + esc(t('remove')) + '</button>' : '');
        return songRow(x, a, air ? '<span class="badge">' + (i + 1) + '</span>' : '');
      }).join('') : '<p class="note">' + esc(t('qEmpty')) + '</p>';
    } else if (k === 'in') {
      var I = Q.filter(function (x) { return x.status === 'pend' || x.status === 'no'; });
      el.innerHTML = I.length ? I.map(function (x) { return songRow(x, '<button class="btn s" data-pk="' + x.id + '">' + esc(t('pickIn')) + '</button>' +
        (x.status === 'pend' ? '<button class="btn g s" data-np="' + x.id + '">' + esc(t('noPick')) + '</button>' : ''), x.status === 'no' ? '<i class="badge">' + esc(t('noPick')) + '</i>' : ''); }).join('')
        : '<p class="note">' + esc(t('inEmpty')) + '</p>';
    } else if (k === 'mine') {
      var M = Q.filter(function (x) { return x.mine; });
      el.innerHTML = M.length ? M.map(function (x) { return songRow(x, x.status === 'pend' ? '<button class="btn g s" data-rm="' + x.id + '">' + esc(t('remove')) + '</button>' : '',
        '<i class="badge">' + esc(x.status === 'pend' ? t('st_pend') : x.status === 'no' ? t('st_no') : x.status === 'playing' ? '🎶' : t('st_wait2')) + '</i>'); }).join('')
        : '<p class="note">' + esc(t('qEmpty')) + '</p>';
    } else if (k === 'm') {
      el.innerHTML = '<div class="row" style="flex-wrap:nowrap"><input class="in" id="mmIn" maxlength="100" placeholder="' + esc(t('memoP')) + '"><button class="btn s" id="mmGo">' + esc(t('memoGo')) + '</button></div>' +
        (S.memos.length ? S.memos.map(function (x) {
          return '<div class="memo"><div class="t"><b>' + esc(x.nick) + '</b> ' + esc(x.text) + ' <i>' + esc(new Date(x.at).toLocaleTimeString(EN ? 'en-US' : 'ko-KR', { hour: 'numeric', minute: '2-digit' })) + '</i></div>' +
            (x.mine || isOwner() ? '<button class="lnk" data-md="' + x.id + '">' + esc(t('del')) + '</button>' : '') + (!x.mine ? '<button class="lnk" data-mr="' + x.id + '" aria-label="report">🚩</button>' : '') + '</div>'; }).join('')
          : '<p class="note">' + esc(t('memoEmpty')) + '</p>');
      var post = function () { askNick(async function () { var v = $('mmIn').value.trim(); if (!v) return; var x = await rpc('dj_memo_add', { p_code: code, p_guest: guest, p_nick: nick, p_text: v });
        if (x && x.ok) { $('mmIn').value = ''; $('mmIn').blur(); refresh(); } else toast(t('e_' + ((x && x.error) || 'fail'))); }); };
      $('mmGo').onclick = post; $('mmIn').onkeydown = function (e) { if (e.key === 'Enter') post(); };
    } else if (k === 'mem') {
      el.innerHTML = S.members.length ? S.members.map(function (x) {
        return '<div class="memo"><div class="t"><b>' + esc(x.nick || '손님') + '</b> ' + (x.state !== 'in' ? '<i class="badge">' + esc(t('st_' + x.state)) + '</i>' : '') + '</div>' +
          (x.state === 'wait' ? '<button class="btn s" data-ms="' + esc(x.guest) + ':in">' + esc(t('approve')) + '</button><button class="btn g s" data-ms="' + esc(x.guest) + ':out">' + esc(t('kick')) + '</button>'
            : x.state === 'in' ? '<button class="btn g s" data-ms="' + esc(x.guest) + ':out">' + esc(t('kick')) + '</button>' : '<button class="btn g s" data-ms="' + esc(x.guest) + ':in">' + esc(t('reIn')) + '</button>') + '</div>';
      }).join('') : '<p class="note">—</p>';
    } else if (k === 'h') {
      if (!S.hist) S.hist = (await rpc('dj_room_history', { p_code: code, p_guest: guest })) || [];
      if (S.tab !== 'h') return;
      el.innerHTML = (S.hist.length ? '<button class="btn g s" id="svAll">' + esc(t('saveHist')) + '</button>' : '') +
        (S.hist.map(function (x, i) { return songRow(x, (mode() !== 'onair' ? '<button class="btn g s" data-ag="' + i + '">🎙</button>' : '') + '<button class="btn g s" data-sv="' + i + '">⭐</button>'); }).join('') || '<p class="note">—</p>');
      el.querySelectorAll('[data-ag]').forEach(function (b) { b.onclick = function () { add(S.hist[+b.dataset.ag], '', true); }; });
      el.querySelectorAll('[data-sv]').forEach(function (b) { b.onclick = function () { saveSongs([S.hist[+b.dataset.sv]]); }; });
      if ($('svAll')) $('svAll').onclick = function () { saveSongs(S.hist, S.room.name); };
    } else if (k === 'p') {
      var ss = await sb.auth.getSession(); var logged = ss && ss.data && ss.data.session;
      if (S.tab !== 'p') return;
      if (!logged) { el.innerHTML = '<p class="note">' + esc(t('loginPl')) + '</p><a class="btn g s" href="../alias_auth.html?next=' + encodeURIComponent('dj/?r=' + code) + '">' + esc(t('login')) + '</a>'; return; }
      var PL = (await rpc('dj_pl_mine')) || []; var canAll = mode() === 'me' || isOwner();
      if (S.tab !== 'p') return;
      el.innerHTML = PL.map(function (x) { return '<div class="song"><img alt="" src="' + esc(x.thumb || '') + '"><div class="t"><b>' + esc(x.name) + '</b><span>' + x.n + (EN ? ' songs' : '곡') + '</span></div><div class="acts">' +
        (canAll ? '<button class="btn s" data-pr="' + x.id + '">' + esc(t('toRoom')) + '</button>' : '') + '</div></div>'; }).join('') || '<p class="note">—</p>';
      el.querySelectorAll('[data-pr]').forEach(function (b) { b.onclick = async function () { b.disabled = true; var r = await rpc('dj_pl_to_room', { p_pl: +b.dataset.pr, p_code: code, p_guest: guest, p_nick: nick || '손님' }); toast(r && r.ok ? '🎶 +' + r.n : t('e_fail')); refresh(); }; });
    }
    el.querySelectorAll('[data-me]').forEach(function (b) { b.onclick = function () { var x = Q.find(function (q) { return q.id === +b.dataset.me; }); if (x) add(x, ''); }; });
    el.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = async function () { b.disabled = true; await rpc('dj_remove', { p_id: +b.dataset.rm, p_guest: guest }); refresh(); }; });
    el.querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = async function () { b.disabled = true; await rpc('dj_pick', { p_code: code, p_guest: guest, p_id: +b.dataset.pk, p_pick: true }); toast(t('picked')); refresh(); }; });
    el.querySelectorAll('[data-np]').forEach(function (b) { b.onclick = async function () { b.disabled = true; await rpc('dj_pick', { p_code: code, p_guest: guest, p_id: +b.dataset.np, p_pick: false }); refresh(); }; });
    el.querySelectorAll('[data-mv]').forEach(function (b) { b.onclick = async function () { var a = b.dataset.mv.split(':'); b.disabled = true; await rpc('dj_move', { p_code: code, p_guest: guest, p_id: +a[0], p_dir: +a[1] }); refresh(); }; });
    el.querySelectorAll('[data-md]').forEach(function (b) { b.onclick = async function () { await rpc('dj_memo_del', { p_code: code, p_guest: guest, p_id: +b.dataset.md }); refresh(); }; });
    el.querySelectorAll('[data-mr]').forEach(function (b) { b.onclick = function () { ask(t('report') + '?', async function () { await rpc('dj_report', { p_code: code, p_guest: guest, p_kind: 'memo', p_target: b.dataset.mr }); toast(t('reported')); }); }; });
    el.querySelectorAll('[data-ms]').forEach(function (b) { b.onclick = async function () { var a = b.dataset.ms.split(':'); b.disabled = true; await rpc('dj_member_set', { p_code: code, p_guest: guest, p_target: a[0], p_state: a[1] }); refresh(); }; });
  }
  // ⚙️ 방장 설정 (종류마다)
  function drawSet() {
    var r = S.room, m = r.mode, el = $('setC'); if (!el) return;
    var h = '<h2>' + esc(t('setT')) + '</h2>' + (r.ai_out ? '<p class="saying">' + esc(t('aiOutOwner')) + (shopOk() ? ' <a href="shop.html" style="color:inherit;font-weight:800">' + esc(t('shop')) + '</a>' : '') + '</p>' : '') +
      '<p class="note" id="aiL"></p><input class="in" id="sName" maxlength="40" value="' + esc(r.name) + '">';
    if (m === 'group') h += '<b>' + esc(t('lockT')) + '</b><div class="seg">' + ['link', 'pin', 'approve'].map(function (k) { return '<label><input type="radio" name="slk" value="' + k + '"' + (r.lock_kind === k ? ' checked' : '') + '>' + esc(t('lk_' + k)) + '</label>'; }).join('') +
      '</div><input class="in" id="sPin" inputmode="numeric" maxlength="8" placeholder="' + esc(t('pinP')) + '"' + (r.lock_kind === 'pin' ? '' : ' hidden') + '>';
    if (m === 'cafe' || m === 'onair') h += '<textarea class="in" id="sIntro" rows="3" maxlength="400" placeholder="' + esc(m === 'cafe' ? t('cafeIntro') : t('showIntro')) + '">' + esc(r.intro || '') + '</textarea>' +
      '<input class="in" id="sDj" maxlength="20" placeholder="' + esc(t('djName')) + '" value="' + esc(r.dj_name || '') + '">';
    if (m === 'cafe') h += '<input class="in" id="sMood" maxlength="40" placeholder="' + esc(t('mood')) + '" value="' + esc(r.mood || '') + '">';
    if (m === 'onair') h += '<label class="fl">' + esc(t('showAt')) + '<input class="in" type="datetime-local" id="sAt" value="' + esc(localInput(r.on_air_at)) + '"></label>' +
      '<label class="fl">' + esc(t('closeAt')) + '<input class="in" type="datetime-local" id="sClose" value="' + esc(localInput(r.req_close_at)) + '"></label>';
    if (m === 'cafe' || m === 'onair') h += '<label class="sw"><input type="checkbox" id="sList"' + (r.listed ? ' checked' : '') + '>' + esc(m === 'cafe' ? t('listCafe') : t('listShow')) + '</label>';
    if (m === 'cafe') h += '<b>' + esc(t('bgT')) + '</b><div class="seg">' + ['off', 'hist', 'pl'].map(function (k) { return '<label><input type="radio" name="sbg" value="' + k + '"' + (r.bg_mode === k ? ' checked' : '') + '>' + esc(t('bg_' + k)) + '</label>'; }).join('') +
      '</div><select class="in" id="sPl" hidden></select>';
    if (m !== 'onair') h += '<label class="sw"><input type="checkbox" id="sAuto"' + (r.auto_next ? ' checked' : '') + '>' + esc(t('autoNext')) + '</label>';
    h += '<label class="fl">' + esc(t('roomLang')) + '<select class="in" id="sLang">' + LANGS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === (r.lang || 'ko') ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
    h += '<label class="sw"><input type="checkbox" id="vPre"' + (r.voice ? ' checked' : '') + '>' + esc(t('vPre')) + '</label><label class="sw"><input type="checkbox" id="vPost"' + (r.voice_post ? ' checked' : '') + '>' + esc(t('vPost')) + '</label>' +
      '<p class="note">' + esc(t('vNote')) + '</p><button class="btn s" id="sGo">' + esc(t('saveSet')) + '</button>' +
      (m === 'onair' && r.onair_state === 'live' ? '<button class="btn g s" id="sEnd">' + esc(t('endNow')) + '</button>' : '');
    el.innerHTML = h + '<div id="jset" style="display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:10px"></div>';
    drawJingles();
    el.querySelectorAll('[name=slk]').forEach(function (x) { x.onchange = function () { $('sPin').hidden = x.value !== 'pin'; }; });
    if ($('sPl')) {
      var showPl = async function () {
        var on = (el.querySelector('[name=sbg]:checked') || {}).value === 'pl'; $('sPl').hidden = !on; if (!on || $('sPl').options.length) return;
        var PL = (await rpc('dj_pl_mine')) || [];
        $('sPl').innerHTML = PL.length ? PL.map(function (x) { return '<option value="' + x.id + '"' + (x.id === r.bg_pl ? ' selected' : '') + '>⭐ ' + esc(x.name) + ' (' + x.n + ')</option>'; }).join('') : '<option value="">' + esc(t('loginPl')) + '</option>';
      };
      el.querySelectorAll('[name=sbg]').forEach(function (x) { x.onchange = showPl; }); showPl();
    }
    $('sGo').onclick = async function () {
      var o = { name: $('sName').value, voice: $('vPre').checked, voice_post: $('vPost').checked, lang: $('sLang').value };
      if (m === 'group') { o.lock_kind = el.querySelector('[name=slk]:checked').value; if ($('sPin').value) o.pin = $('sPin').value; else if (o.lock_kind === 'pin' && r.lock_kind !== 'pin') return toast(t('pinForm')); }
      if ($('sIntro')) o.intro = $('sIntro').value; if ($('sDj')) o.dj_name = $('sDj').value; if ($('sMood')) o.mood = $('sMood').value; if ($('sList')) o.listed = $('sList').checked;
      if ($('sAt')) { if (!$('sAt').value) return toast(t('needTime')); o.on_air_at = new Date($('sAt').value).toISOString(); o.req_close_at = $('sClose').value ? new Date($('sClose').value).toISOString() : ''; }
      if ($('sPl')) { o.bg_mode = el.querySelector('[name=sbg]:checked').value; if (o.bg_mode === 'pl') o.bg_pl = $('sPl').value; }
      if ($('sAuto')) o.auto_next = $('sAuto').checked;
      var x = await rpc('dj_room_set', { p_code: code, p_guest: guest, p: o });
      toast(x && x.ok ? t('savedSet') : t(x && x.error === 'pin_form' ? 'pinForm' : x && x.error === 'need_time' ? 'needTime' : 'e_fail'));
      if (x && x.ok) { await state(); build(); }
    };
    if ($('sEnd')) $('sEnd').onclick = function () { ask(t('endQ'), async function () { await rpc('dj_onair', { p_code: code, p_guest: guest, p_start: false }); refresh(); }); };
  }
  // 🎙 방장 목소리 징글 고르기 (46)
  async function drawJingles() {
    var el = $('jset'); if (!el) return;
    var me = await rpc('dj_me'); if (!me || !me.ok) { el.innerHTML = ''; return; }
    if ($('aiL')) $('aiL').textContent = t('aiLeft', { n: Number(me.ai_left || 0).toLocaleString() });
    var r = S.room, on = (r.jingle_ids || []).map(Number), J = me.jingles || [];
    el.innerHTML = '<b>' + esc(t('jT')) + '</b>' + (J.length ? J.map(function (x) { return '<label class="sw"><input type="checkbox" data-jid="' + x.id + '"' + (on.indexOf(x.id) >= 0 ? ' checked' : '') + '>' + esc(x.name) + ' <span class="note">' + x.dur + (EN ? 's' : '초') + '</span></label>'; }).join('') +
        '<label class="fl">' + esc(t('jWhen')) + '<select class="in" id="jW">' + ['off', 'every', 'n3', 'rand', 'start'].map(function (k) { return '<option value="' + k + '"' + (r.jingle_when === k ? ' selected' : '') + '>' + esc(t('j_' + k)) + '</option>'; }).join('') + '</select></label>' +
        '<button class="btn g s" id="jGo">' + esc(t('jSave')) + '</button>' : '<p class="note">' + esc(t('jNone')) + '</p>') +
      (shopOk() ? '<a class="btn g s" href="shop.html#jg">' + esc(t('jMake')) + '</a>' : '');
    if ($('jGo')) $('jGo').onclick = async function () {
      var ids = Array.from(el.querySelectorAll('[data-jid]:checked')).map(function (x) { return +x.dataset.jid; });
      var x = await rpc('dj_jingle_set', { p_code: code, p_guest: guest, p_ids: ids, p_when: $('jW').value });
      toast(x && x.ok ? t('savedSet') : t('e_fail')); if (x && x.ok) refresh();
    };
  }
  async function saveSongs(items, defName) {
    var ss = await sb.auth.getSession();
    if (!(ss && ss.data && ss.data.session)) { toast(t('loginPl'), 3500); return; }
    var PL = (await rpc('dj_pl_mine')) || [];
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card"><h2>' + esc(t('pickPl')) + '</h2>' + PL.map(function (x) { return '<button class="btn g s" data-pl="' + x.id + '" style="justify-content:flex-start">⭐ ' + esc(x.name) + ' (' + x.n + ')</button>'; }).join('') +
      '<div class="row"><input class="in" id="plN" style="flex:1" maxlength="40" placeholder="' + esc(t('plName')) + '" value="' + esc(defName || '') + '"><button class="btn s" id="plNew">' + esc(t('newPl')) + '</button></div>' +
      '<button class="btn g s" id="plX">' + esc(t('cancel')) + '</button></div>';
    document.body.appendChild(m);
    var go = async function (pl, name) {
      var r = await rpc('dj_pl_add', { p_pl: pl, p_name: name, p_items: items.map(function (x) { return { video_id: x.video_id, title: x.title, channel: x.channel || '', thumb: x.thumb || '', dur: x.dur || null }; }) });
      m.remove(); toast(r && r.ok ? t('saved') : t('e_fail'));
    };
    m.querySelectorAll('[data-pl]').forEach(function (b) { b.onclick = function () { go(+b.dataset.pl, null); }; });
    $('plNew').onclick = function () { go(null, $('plN').value); }; $('plX').onclick = function () { m.remove(); };
  }

  /* ───────── 찾기 · 신청 ───────── */
  var FN = (window.AL && AL.SUPABASE_URL ? AL.SUPABASE_URL : '') + '/functions/v1/dj-search';
  async function call(body) {
    try {
      var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: AL.SUPABASE_ANON, Authorization: 'Bearer ' + AL.SUPABASE_ANON }, body: JSON.stringify(body) });
      return await r.json();
    } catch (e) { return { ok: false, error: 'fail' }; }
  }
  async function find(body) {
    if (!body.audio && !(body.say || '').trim()) return;
    var msg = $('rqMsg'), res = $('res'); msg.textContent = t('finding'); res.innerHTML = '';
    body.lang = LANGF; body.room = code;
    var d = await call(body);
    if (!d || !d.ok) { msg.textContent = t('e_' + ((d && d.error) || 'fail')); return; }
    msg.textContent = d.heard && body.audio ? t('heard') + d.heard : '';
    var items = d.items || [];
    if (!items.length) { msg.textContent = t('noFound'); return; }
    var first = d.best >= 0 ? [items[d.best]] : items.slice(0, 5);
    var rest = d.best >= 0 ? items.filter(function (x, i) { return i !== d.best; }) : [];
    var pk = mode() === 'me' ? t('pickMe') : t('pick');
    res.innerHTML = (mode() === 'me' ? '<input type="hidden" id="nt" value="">' : '<label class="note">' + esc(t('note')) + '<input class="in" id="nt" maxlength="200" value="' + esc(d.note || '') + '"></label>') +
      first.map(function (x, i) { return songRow(x, '<button class="btn s" data-pk2="f' + i + '">' + esc(pk) + '</button>'); }).join('') +
      (rest.length ? '<details><summary class="note" style="cursor:pointer;font-weight:800">' + esc(t('others')) + '</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">' +
        rest.map(function (x, i) { return songRow(x, '<button class="btn g s" data-pk2="r' + i + '">' + esc(pk) + '</button>'); }).join('') + '</div></details>' : '');
    res.querySelectorAll('[data-pk2]').forEach(function (b) { b.onclick = function () { var k = b.dataset.pk2; var x = k[0] === 'f' ? first[+k.slice(1)] : rest[+k.slice(1)]; add(x, $('nt').value); }; });
  }
  function add(x, note, force, quiet) {
    var go = async function () {
      var d = await rpc('dj_add', { p_code: code, p_guest: guest, p_nick: nick || 'DJ', p_video: x.video_id, p_title: x.title, p_channel: x.channel || '', p_thumb: x.thumb || '', p_dur: x.dur || null, p_note: note || null, p_force: !!force });
      if (!d || !d.ok) {
        var e = d && d.error; if (quiet) return d;
        if (e === 'recent') { ask(t('recentE'), function () { add(x, note, true); }); return d; }
        toast(t({ my_limit: 'myLimit', full: 'full', closed: 'closed', no_room: 'e_no_room', no_access: 'e_no_access' }[e] || 'e_fail')); return d;
      }
      // 🎵 2027-01-01 멈춰 둔 상태에서 방장이 새 곡을 신청하면: 멈춘 곡을 이어 틀지 않고 새 곡을 바로 (dj_play_now, SQL 56)
      if (!quiet && !d.pend && !d.merged && d.id && isOwner() && S.room && S.room.paused_pos != null && String(x.video_id).indexOf('tr:') !== 0) {
        var pn = await rpc('dj_play_now', { p_code: code, p_guest: guest, p_id: d.id });
        if (pn && pn.ok) { if (!S.started && $('tap')) { S.started = true; $('tap').hidden = true; keepAwake(true); } S.loaded = null; refresh(); }
      }
      if (!quiet) {
        toast(d.already ? t('already') : d.merged ? t('merged') : d.pend ? t('addedAir') : t('added'), d.pend ? 3500 : 2600);
        if ($('res')) $('res').innerHTML = ''; if ($('rq')) $('rq').value = '';
        if (d.pend) S.tab = 'mine';
        if (mode() === 'me' && !S.started && $('tap')) { S.started = true; $('tap').hidden = true; S.loaded = null; keepAwake(true); }   // 내 전용: 「틀기」가 곧 시작
      }
      refresh(); return d;
    };
    if (quiet || mode() === 'me') return go();
    askNick(go);
  }

  /* 🎙 말로 신청 — 15초까지 */
  var rec = null;
  async function mic() {
    var b = $('mic');
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast(t('micNo')); return; }
    try {
      var st = await navigator.mediaDevices.getUserMedia({ audio: true });
      var chunks = [], mty = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '');
      rec = new MediaRecorder(st, mty ? { mimeType: mty } : undefined);
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = async function () {
        st.getTracks().forEach(function (x) { x.stop(); }); b.classList.remove('rec'); rec = null;
        var blob = new Blob(chunks, { type: mty || 'audio/webm' }); if (blob.size < 2000) return;
        var buf = new Uint8Array(await blob.arrayBuffer()), s = ''; for (var i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        find({ audio: btoa(s) });
      };
      rec.start(); b.classList.add('rec'); $('rqMsg').textContent = t('rec');
      setTimeout(function () { if (rec) rec.stop(); }, 15000);
    } catch (e) { toast(t('micNo')); rec = null; }
  }

  /* 🔁 신청곡이 없으면 비슷한 곡 이어 틀기 — 방장 화면 한 곳에서만 (곡이 40초 남았을 때 · 곡마다 한 번) */
  async function autoNext() {
    var r = S.room; if (!r || !r.auto_next || !isOwner() || r.mode === 'onair' || S.autoBusy) return;
    if (S.queue.some(function (x) { return x.status === 'wait'; })) return;
    var cur = S.queue.find(function (x) { return x.id === r.now_id; });
    if (r.now_id && (!cur || !cur.dur || cur.dur - pos() > 40)) return;
    var key = r.now_id || 'none';
    if (S.autoFor === key) return;
    S.autoBusy = true;
    try {
      var H = S.hist || (await rpc('dj_room_history', { p_code: code, p_guest: guest })) || []; S.hist = H;
      var recent = H.slice(0, 6).map(function (x) { return x.title; }); if (cur && recent.indexOf(cur.title) < 0) recent.unshift(cur.title);
      if (!recent.length) return;
      S.autoFor = key;
      var d = await call({ similar: recent, mood: r.mood || '', lang: LANGF, room: code });
      if (!d || !d.ok) return;
      for (var i = 0; i < (d.items || []).length; i++) { var x = await add(d.items[i], null, false, true); if (x && x.ok) break; }
    } finally { S.autoBusy = false; }
  }

  /* ───────── 함께 듣기 (유튜브 플레이어) ───────── */
  function loadYT() {
    if (window.YT && YT.Player) return onYT();
    if (S.ytLoading) return; S.ytLoading = true;
    window.onYouTubeIframeAPIReady = onYT;
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  function onYT() {
    if (S.player || !$('yt')) return;
    S.player = new YT.Player('yt', { width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, modestbranding: 1, autoplay: 0 },
      events: { onReady: function () { S.ytReady = true; sync(true); }, onStateChange: onState, onError: onErr } });
  }
  function now() { return Date.now() + S.off; }
  function pos() { var r = S.room; if (!r || !r.started_at) return 0; if (r.paused_pos != null) return r.paused_pos; return (now() - new Date(r.started_at).getTime()) / 1000; }
  /* 🎤 48: 내 곡(우리 플레이어) — 유튜브와 같은 시계(started_at)로 맞춤 */
  function stopTrack() { if (S.au && !S.au.paused) { try { S.au.pause(); } catch (e) {} } if ($('plr')) $('plr').classList.remove('trkon'); if ($('trk')) $('trk').hidden = true; }
  function syncTrack(force) {
    var r = S.room, a = S.au;
    if (!a) {
      a = S.au = new Audio(); a.preload = 'auto';
      a.onended = function () { if (S.room && S.room.now_id && !S.solo) { var id = S.room.now_id; setTimeout(function () { next(id); }, 800); } };
      a.onerror = function () { if (S.room && S.room.now_id && S.trkSrc) next(S.room.now_id); };
    }
    try { if (S.player && S.ytReady) S.player.pauseVideo(); } catch (e) {}
    if ($('plr')) $('plr').classList.add('trkon');
    var cur = S.queue.find(function (x) { return x.id === r.now_id; }) || {};
    if ($('trk')) { $('trk').hidden = false; $('trk').innerHTML = (cur.thumb ? '<img alt="" src="' + esc(cur.thumb) + '">' : '<span class="big">🎤</span>') + '<b>' + esc(r.now_title || '') + '</b>'; }
    if (S.trkSrc !== r.now_track_url) { S.trkSrc = r.now_track_url; a.src = r.now_track_url || ''; }
    if (!S.started || !r.now_track_url) return;
    var p = pos();
    if (r.paused_pos != null) { a.pause(); return; }
    if (p < 0) { a.pause(); clearTimeout(S.wait); S.wait = setTimeout(function () { sync(true); }, -p * 1000); return; }
    if (force || Math.abs((a.currentTime || 0) - p) > 3) { try { a.currentTime = p; } catch (e) {} }
    if (a.paused) { var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); }
  }
  function sync(force) {
    var r0 = S.room;
    if (r0 && r0.now_video && String(r0.now_video).indexOf('tr:') === 0) { if (!S.solo || force) syncTrack(force); return; }
    stopTrack();
    var r = S.room; if (!S.ytReady || !r || !S.player) return;
    try {
      if (!r.now_video) { S.player.stopVideo(); S.loaded = null; return; }
      if (S.solo && !force) return;
      var p = pos();
      if (S.loaded !== r.now_video) {
        S.loaded = r.now_video;
        if (p < 0) { S.player.cueVideoById({ videoId: r.now_video, startSeconds: 0 }); clearTimeout(S.wait); S.wait = setTimeout(function () { sync(true); }, -p * 1000); return; }
        if (S.started) S.player.loadVideoById({ videoId: r.now_video, startSeconds: Math.max(0, p) }); else S.player.cueVideoById({ videoId: r.now_video, startSeconds: Math.max(0, p) });
        return;
      }
      if (!S.started) return;
      if (r.paused_pos != null) { S.player.pauseVideo(); return; }
      if (p < 0) { S.player.pauseVideo(); clearTimeout(S.wait); S.wait = setTimeout(function () { sync(true); }, -p * 1000); return; }
      var cur = S.player.getCurrentTime() || 0;
      if (force || Math.abs(cur - p) > 3) S.player.seekTo(p, true);
      if (S.player.getPlayerState() !== 1) S.player.playVideo();
    } catch (e) {}
  }
  function next(id) { rpc('dj_next', { p_code: code, p_expect: id, p_guest: guest }).then(function () { refresh(); }); }
  function onState(e) { if (e.data === 0 && S.room && S.room.now_id && !S.solo) { var id = S.room.now_id; setTimeout(function () { next(id); }, 800); } }
  function onErr() { if (S.room && S.room.now_id) next(S.room.now_id); }
  // 영상 길이를 넘겼는데도 그대로면(모두 화면을 끈 경우 등) 다음으로
  setInterval(function () {
    var r = S.room; if (!r || !S.built) return;
    if (r.now_id && r.paused_pos == null) { var q = S.queue.find(function (x) { return x.id === r.now_id; }); if (q && q.dur && pos() > q.dur + 8) next(r.now_id); }
    if (!S.solo) sync(false);
    autoNext();
  }, 5000);

  /* 🎙 AI DJ 멘트 — 곡이 바뀔 때 (방장이 켠 경우 · 이 폰에서 끄지 않았으면) */
  function hideSay() { if ($('say')) $('say').hidden = true; }
  function playUrl(src) {   // 끝나면 풀리는 약속
    return new Promise(function (ok) {
      try { if (S.audio) S.audio.pause(); S.audio = new Audio(src); S.audio.onended = ok; S.audio.onerror = ok; var p = S.audio.play(); if (p && p.catch) p.catch(ok); setTimeout(ok, 35000); } catch (e) { ok(); }
    });
  }
  async function intro() {
    var r = S.room; if (!r || !r.now_id || S.introFor === r.now_id) return;
    S.introFor = r.now_id;
    if (r.now_jingle && pos() < 0 && S.voiceOn && S.started) {   // 🎙 방장 목소리 징글 먼저
      if ($('say')) { $('say').innerHTML = '🎙 ' + esc(r.dj_name || t('owner')); $('say').hidden = false; }
      await playUrl(AL.SUPABASE_URL + '/storage/v1/object/public/dj-jingles/' + r.now_jingle);
      hideSay(); if (S.room.now_id !== r.now_id) return;
    }
    if (!(r.voice || (r.voice_post && r.prev_id)) || pos() > 1) return;
    var cur = S.queue.find(function (x) { return x.id === r.now_id; }); if (cur && cur.auto) return;
    var d = await call({ intro: r.now_id }); if (!d || !d.ok) return;
    if ($('say')) { $('say').innerHTML = esc(t('aiVoice')) + ' · ' + esc(d.text); $('say').hidden = false; }
    if (S.voiceOn && S.started && d.audio) { playUrl('data:audio/mpeg;base64,' + d.audio).then(hideSay); }
    setTimeout(hideSay, 20000);
  }

  /* 실시간: 비밀 채널 신호 + 듣는 사람 수 · 신호가 없으면 5초, 있으면 20초마다 읽기 */
  function refresh() { clearTimeout(S.rt); S.rt = setTimeout(function () { state(); }, 150); }
  function listen() {
    if (S.ch) return;
    var ch = S.ch = sb.channel('dj-' + S.room.tok, { config: { presence: { key: guest }, broadcast: { self: false } } });
    ch.on('broadcast', { event: 'chg' }, refresh);
    ch.on('presence', { event: 'sync' }, function () { S.listeners = Math.max(1, Object.keys(ch.presenceState()).length); drawHead(); });
    ch.subscribe(function (s) { S.live = s === 'SUBSCRIBED'; if (S.live) ch.track({ n: nick || '', at: Date.now() }); });
    (function poll() { setTimeout(async function () { if (!document.hidden) await state(); poll(); }, S.live ? 20000 : 5000); })();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { refresh(); sync(true); if (S.started) keepAwake(true); } });
  }
  async function share() {
    var r = S.room, url = /(^|\.)wafa\.kr$/.test(location.hostname) ? 'https://mydj.kr/' + code : location.origin + location.pathname + '?r=' + code;   // 🔗 짧은 초대 주소 (mydj.kr → wafa.kr/dj/?r=)
    var txt = r.mode === 'onair' ? t('sh_onair', { r: r.name, t: fmtT(r.on_air_at) }) : r.mode === 'cafe' ? t('sh_cafe', { r: r.name }) : t('sh_group', { r: r.name }) + (r.lock_kind === 'pin' ? t('sh_pin') : '');
    if (navigator.share) { try { await navigator.share({ title: 'DJ 위브', text: txt, url: url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(txt + ' ' + url); toast(t('copied')); } catch (e) { window.prompt && window.prompt('', txt + ' ' + url); }
  }
  function ics() {   // 📅 방송을 내 달력에 (10분 전 알림)
    var r = S.room, s = new Date(r.on_air_at), e = new Date(s.getTime() + 3600e3), f = function (d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
    var url = /(^|\.)wafa\.kr$/.test(location.hostname) ? 'https://mydj.kr/' + code : location.origin + location.pathname + '?r=' + code, nm = r.name.replace(/[,;\n\\]/g, ' ');
    var body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DJ Weve//KO', 'BEGIN:VEVENT', 'UID:dj-' + code + '@wafa.kr', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(s), 'DTEND:' + f(e),
      'SUMMARY:📻 ' + nm, 'DESCRIPTION:' + url, 'URL:' + url, 'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:' + nm, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = 'dj-weve-' + code + '.ics'; document.body.appendChild(a); a.click(); a.remove();
  }

  // 📻 품는 화면이 쓰는 창구
  window.DJ = { S: S, code: function () { return code; }, guest: function () { return guest; }, nick: function () { return nick; }, rpc: rpc, call: call, add: add, find: find,
                refresh: refresh, askNick: askNick, toast: toast, t: t, esc: esc, pos: pos, lang: function () { return LANGF; },
                mute: function (on) { S.muted = !!on; try { if (S.player) { if (on) S.player.mute(); else S.player.unMute(); } } catch (e) {} try { if (S.au) S.au.muted = !!on; } catch (e) {} },   // 📞 52: 전화 · 생방송 중에는 이 화면의 노래 소리를 끔
                start: function () { if (!S.started) { S.started = true; if ($('tap')) $('tap').hidden = true; S.loaded = null; keepAwake(true); sync(true); } } };
  /* 시작 */
  (async function () {
    if (!sb) { $('app').textContent = 'alias_common.js'; return; }
    if (EMB) return enter();
    if (!code) return home();
    enter();
  })();
})();
