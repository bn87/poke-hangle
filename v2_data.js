/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_data.js
   학습 자료 · 커리큘럼 · 낱말 데이터 (기존 데이터 보존)
   ============================================================ */
(function () {
  'use strict';
  var PKV2 = window.PKV2 = window.PKV2 || {};

  var CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  var JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  var JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

  var ICHO = {}, IJUNG = {}, IJONG = {};
  CHO.forEach(function (j, i) { ICHO[j] = i; });
  JUNG.forEach(function (j, i) { IJUNG[j] = i; });
  JONG.forEach(function (j, i) { if (j) IJONG[j] = i; });

  /* ---------------- 공통 조사(助詞) 도우미 ----------------
     받침 유무로 '이/가', '을/를', '은/는', '이라고/라고'를 고른다.
     한 글자 자모도 글자 이름으로 판단한다 — 'ㅁ'은 '미음'(받침 있음) → 'ㅁ'이라고,
     'ㅏ'는 '아'(받침 없음) → 'ㅏ'라고. */
  var DIGIT_JONG = { '0': 1, '1': 1, '2': 0, '3': 1, '4': 0, '5': 0, '6': 1, '7': 1, '8': 1, '9': 0 };
  function hasJong(text) {
    var s = String(text == null ? '' : text);
    if (!s) return false;
    var c = s.charCodeAt(s.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return ((c - 0xAC00) % 28) !== 0;  /* 완성형 음절 */
    if (c >= 0x3131 && c <= 0x314E) return true;   /* 자음 자모 — 이름이 기역·미음·히읗처럼 받침으로 끝난다 */
    if (c >= 0x314F && c <= 0x3163) return false;  /* 모음 자모 — 이름이 아·오·이처럼 받침이 없다 */
    if (DIGIT_JONG.hasOwnProperty(s.charAt(s.length - 1))) return !!DIGIT_JONG[s.charAt(s.length - 1)];
    return false;
  }
  /* 조사까지 붙인 문자열 */
  function josa(text, withJong, withoutJong) {
    return String(text == null ? '' : text) + (hasJong(text) ? withJong : withoutJong);
  }
  /* 조사만 (따옴표로 감싼 글자 뒤에 붙일 때) */
  function josaPart(text, withJong, withoutJong) {
    return hasJong(text) ? withJong : withoutJong;
  }

  function syl(cho, jung, jong) {
    var c = ICHO[cho], v = IJUNG[jung];
    if (c == null || v == null) return '';
    var j = jong ? (IJONG[jong] || 0) : 0;
    return String.fromCharCode(0xAC00 + c * 588 + v * 28 + j);
  }
  function split(ch) {
    var code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return null;
    return { cho: CHO[Math.floor(code / 588)], jung: JUNG[Math.floor((code % 588) / 28)], jong: JONG[code % 28] };
  }
  function isHangul(ch) {
    var c = ch.charCodeAt(0);
    return c >= 0xAC00 && c <= 0xD7A3;
  }
  function syllables(word) {
    var out = [];
    for (var i = 0; i < word.length; i++) if (isHangul(word[i])) out.push(word[i]);
    return out;
  }

  /* ---------------- 커리큘럼 8단계 ---------------- */
  var STAGES = [
    { id: 1, key: 'consonant', name: '자음 탐험', ico: 'ㄱ', emoji: '🔤', tip: '자음의 모양과 이름을 익혀요' },
    { id: 2, key: 'vowel',     name: '모음 탐험', ico: 'ㅏ', emoji: '🅰️', tip: '모음의 소리와 방향을 익혀요' },
    { id: 3, key: 'merge',     name: '글자 합체', ico: 'ㄱ+ㅏ', emoji: '🧩', tip: '자음과 모음이 만나 글자가 돼요' },
    { id: 4, key: 'vowelswap', name: '모음 바꾸기', ico: '가·거', emoji: '🔄', tip: '모음이 바뀌면 소리도 바뀌어요' },
    { id: 5, key: 'conswap',   name: '자음 바꾸기', ico: '가·나', emoji: '🔀', tip: '자음이 바뀌면 소리도 바뀌어요' },
    { id: 6, key: 'word',      name: '받침 없는 낱말', ico: '나무', emoji: '📖', tip: '배운 글자로 낱말을 읽어요' },
    { id: 7, key: 'batchim',   name: '받침 탐험', ico: '받', emoji: '🌱', tip: '글자 아래에 받침이 붙어요' },
    { id: 8, key: 'sentence',  name: '문장 모험', ico: '문장', emoji: '💬', tip: '짧은 문장을 읽고 이해해요' }
  ];

  /* 자음: 처음에는 구별하기 쉬운 것부터 */
  var JAMO = ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  var JORDER = ['ㅁ','ㄴ','ㅇ','ㄱ','ㅅ','ㄷ','ㄹ','ㅂ','ㅈ','ㅎ','ㅋ','ㅌ','ㅍ','ㅊ'];
  var JNAME = { 'ㄱ':'기역','ㄴ':'니은','ㄷ':'디귿','ㄹ':'리을','ㅁ':'미음','ㅂ':'비읍','ㅅ':'시옷','ㅇ':'이응',
                'ㅈ':'지읒','ㅊ':'치읓','ㅋ':'키읔','ㅌ':'티읕','ㅍ':'피읖','ㅎ':'히읗',
                'ㄲ':'쌍기역','ㄸ':'쌍디귿','ㅃ':'쌍비읍','ㅆ':'쌍시옷','ㅉ':'쌍지읒' };
  /* 자음 '소리'(초성으로 쓰일 때) — 이름과 구분해서 가르친다 */
  var JSOUND = { 'ㄱ':'그','ㄴ':'느','ㄷ':'드','ㄹ':'르','ㅁ':'므','ㅂ':'브','ㅅ':'스','ㅇ':'응',
                 'ㅈ':'즈','ㅊ':'츠','ㅋ':'크','ㅌ':'트','ㅍ':'프','ㅎ':'흐',
                 'ㄲ':'끄','ㄸ':'뜨','ㅃ':'쁘','ㅆ':'쓰','ㅉ':'쯔' };

  var VOWEL = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  var VBASIC = ['ㅏ','ㅓ','ㅗ','ㅜ','ㅡ','ㅣ','ㅑ','ㅕ','ㅛ','ㅠ'];
  var VNAME = { 'ㅏ':'아','ㅐ':'애','ㅑ':'야','ㅒ':'얘','ㅓ':'어','ㅔ':'에','ㅕ':'여','ㅖ':'예','ㅗ':'오','ㅘ':'와',
                'ㅙ':'왜','ㅚ':'외','ㅛ':'요','ㅜ':'우','ㅝ':'워','ㅞ':'웨','ㅟ':'위','ㅠ':'유','ㅡ':'으','ㅢ':'의','ㅣ':'이' };
  var VERTICAL = 'ㅏㅑㅓㅕㅣㅐㅒㅔㅖ';
  var HORIZONTAL = 'ㅗㅛㅜㅠㅡ';
  var VPAIRS = [['ㅏ','ㅓ'], ['ㅗ','ㅜ'], ['ㅑ','ㅕ'], ['ㅛ','ㅠ'], ['ㅡ','ㅣ']];
  var VDIR = {
    'ㅏ': '아는 오른쪽으로 나와 있어', 'ㅓ': '어는 왼쪽으로 나와 있어',
    'ㅑ': '야는 오른쪽으로 두 번 나와 있어', 'ㅕ': '여는 왼쪽으로 두 번 나와 있어',
    'ㅗ': '오는 위로 올라가', 'ㅜ': '우는 아래로 내려가',
    'ㅛ': '요는 위로 두 번 올라가', 'ㅠ': '유는 아래로 두 번 내려가',
    'ㅡ': '으는 옆으로 누워 있어', 'ㅣ': '이는 위아래로 서 있어'
  };

  /* ---------------- 낱말 (커리큘럼 단계별) ---------------- */
  /* 6단계: 받침 없는 낱말 (모두 그림 있음) */
  var W6_EASY = ['나무','바다','사자','오리','모자','우유','두부','고기'];
  var W6_MID = ['바나나','토마토','고구마','다리미','소나무'];
  /* 7단계: 받침 낱말 (그림 있는 것 / 글자·소리로만 내는 것) */
  /* 받침 붙이기(mg6)는 그림이 있는 한 글자만 쓴다 — 아이가 그림·글자·받침을 한눈에 본다 */
  var W7_IMG = ['밤','손','물','강','곰','공','별','달','꽃','빵','양'];
  var W7_TEXT = ['눈','산','집','책','불','봄','꿀','돌','국','감','김','발','알'];
  /* 7단계 받침 합체 — 모두 WORD_IMGS 그림이 있는 낱말 */
  var W7_MERGE = [
    { base: '바', jong: 'ㅁ', word: '밤' },
    { base: '소', jong: 'ㄴ', word: '손' },
    { base: '무', jong: 'ㄹ', word: '물' },
    { base: '가', jong: 'ㅇ', word: '강' },
    { base: '고', jong: 'ㅁ', word: '곰' },
    { base: '고', jong: 'ㅇ', word: '공' },
    { base: '벼', jong: 'ㄹ', word: '별' },
    { base: '다', jong: 'ㄹ', word: '달' },
    { base: '꼬', jong: 'ㅊ', word: '꽃' },
    { base: '빠', jong: 'ㅇ', word: '빵' },
    { base: '아', jong: 'ㅇ', word: '양' }
  ];
  /* 1단계: 그림 + 첫 자음 */
  var C1_WORDS = ['나무','모자','사자','우유','고기','바다','다리미','자동차','치즈','키위','토마토','포도','하마','오리','곰','양','개','비','배','소','해','별','달','공','눈','손','물','밤','강','산'];
  /* 4·5단계 합체/바꾸기 글자 */
  var SWAP_V = [['가','거'],['고','구'],['그','기'],['나','너'],['노','누'],['마','머'],['모','무'],['바','버'],['보','부'],['사','서'],['소','수'],['하','허']];
  var SWAP_C = [['가','나'],['나','다'],['다','라'],['라','마'],['고','노'],['노','도'],['도','로'],['모','보'],['구','누'],['누','두']];
  var JDIR_PAIRS = [['ㄱ','ㄴ'],['ㄷ','ㄹ'],['ㅁ','ㅂ'],['ㅅ','ㅈ']];

  /* ---------------- 합체 배틀 ---------------- */
  var MERGE = {
    L1: [ {w:'가', parts:['ㄱ','ㄴ','ㅏ','ㅗ']}, {w:'너', parts:['ㄴ','ㄷ','ㅓ','ㅏ']}, {w:'모', parts:['ㅁ','ㅂ','ㅗ','ㅜ']},
          {w:'수', parts:['ㅅ','ㅈ','ㅜ','ㅗ']}, {w:'미', parts:['ㅁ','ㅂ','ㅣ','ㅓ']} ],
    L2: [ {w:'가', cho:'ㄱ'}, {w:'고', cho:'ㄱ'}, {w:'나', cho:'ㄴ'}, {w:'너', cho:'ㄴ'}, {w:'모', cho:'ㅁ'}, {w:'미', cho:'ㅁ'}, {w:'수', cho:'ㅅ'}, {w:'사', cho:'ㅅ'} ],
    L3: [ {w:'가', jung:'ㅏ'}, {w:'나', jung:'ㅏ'}, {w:'고', jung:'ㅗ'}, {w:'누', jung:'ㅜ'}, {w:'미', jung:'ㅣ'}, {w:'모', jung:'ㅗ'} ],
    L4: [ {w:'가'}, {w:'너'}, {w:'모'}, {w:'수'}, {w:'미'}, {w:'고'}, {w:'누'}, {w:'사'} ],
    L5: [ {w:'가'}, {w:'고'}, {w:'미'}, {w:'수'}, {w:'노'}, {w:'두'} ],
    L6: [ {w:'밤'}, {w:'손'}, {w:'물'}, {w:'강'}, {w:'곰'}, {w:'공'}, {w:'별'}, {w:'달'}, {w:'꽃'}, {w:'빵'}, {w:'양'} ]
  };

  /* ---------------- 문장 (8단계) ---------------- */
  var SENT = [
    { s: '나무가 커요.', img: '나무', blank: '커요', opts: ['커요','작아요','자요'] },
    { s: '나비가 날아요.', img: '나비', blank: '날아요', opts: ['날아요','걸어요','자요'] },
    { s: '고기가 있어요.', img: '고기', blank: '있어요', opts: ['있어요','없어요','자요'] },
    { s: '오리가 수영해요.', img: '오리', blank: '수영해요', opts: ['수영해요','날아요','울어요'] },
    { s: '사자가 커요.', img: '사자', blank: '커요', opts: ['커요','작아요','빨라요'] },
    { s: '우유를 마셔요.', img: '우유', blank: '마셔요', opts: ['마셔요','먹어요','버려요'] },
    { s: '모자를 써요.', img: '모자', blank: '써요', opts: ['써요','벗어요','팔아요'] },
    { s: '바다가 넓어요.', img: '바다', blank: '넓어요', opts: ['넓어요','좁아요','높아요'] },
    { s: '사과가 빨개요.', img: '사과', blank: '빨개요', opts: ['빨개요','파래요','노래요'] },
    { s: '두부를 먹어요.', img: '두부', blank: '먹어요', opts: ['먹어요','마셔요','던져요'] },
    { s: '아빠가 가요.', img: '', blank: '가요', opts: ['가요','와요','자요'], family: true },
    { s: '엄마가 와요.', img: '', blank: '와요', opts: ['와요','가요','서요'], family: true },
    { s: '수민이가 웃어요.', img: '', blank: '웃어요', opts: ['웃어요','울어요','자요'], family: true },
    { s: '수현이가 자요.', img: '', blank: '자요', opts: ['자요','놀아요','뛰어요'], family: true }
  ];

  /* ---------------- 유사어 / 혼동 방지 ---------------- */
  var SIMILAR = {
    '차': ['자동차'], '자동차': ['차'], '개': ['강아지'], '강아지': ['개'], '고양이': ['아기 고양이'],
    '빵': ['식빵'], '식빵': ['빵'], '눈': ['눈사람'], '눈사람': ['눈'], '배': ['배추'], '배추': ['배'],
    '새': ['새우'], '새우': ['새'], '소': ['소나무'], '소나무': ['소'], '물': ['물고기'], '모자': ['안경'],
    '사자': ['호랑이'], '호랑이': ['사자'], '오리': ['백조'], '백조': ['오리']
  };

  /* ---------------- 칭찬 (20종 이상) ---------------- */
  var PRAISE = [
    'v2.pra.01','v2.pra.02','v2.pra.03','v2.pra.04','v2.pra.05','v2.pra.06','v2.pra.07','v2.pra.08',
    'v2.pra.09','v2.pra.10','v2.pra.11','v2.pra.12','v2.pra.13','v2.pra.14','v2.pra.15','v2.pra.16',
    'v2.pra.17','v2.pra.18','v2.pra.19','v2.pra.20','v2.pra.21','v2.pra.22'
  ];
  var PRAISE_TXT = ['정확해!','맞았어!','이번에는 혼자 해냈네!','글자를 잘 찾았어!','다시 도전해서 성공했네!',
    '저번에 배운 글자를 기억했구나!','글자를 하나씩 잘 읽었어!','처음 보는 글자도 읽었네!','최고야!','멋지다!',
    '정말 잘했어!','대단해!','딱 맞았어!','완벽해!','똑똑하구나!','정답이야!','해냈구나!','훌륭해!','잘 읽었어!',
    '짝짝짝, 잘했어!','우와, 멋진데!','한 번에 맞혔어!'];

  /* ---------------- 가족 ---------------- */
  var FAMILY_DEFAULT = {
    child: '수민',
    members: [
      { name: '수민', role: '아이', nick: '수민이' },
      { name: '수현', role: '동생', nick: '수현이' },
      { name: '엄마', role: '엄마', nick: '엄마' },
      { name: '아빠', role: '아빠', nick: '아빠' }
    ]
  };
  /* 내 이름에서 실제 낱말로 */
  var NAME_EXPAND = { '수': ['수박','수영','수건','수저'], '민': ['민들레'], '현': ['현관'] };

  /* ---------------- 10개 학습 영역 ---------------- */
  var AREAS = [
    { key: 'ja',  name: '자음 인식' },
    { key: 'vo',  name: '모음 인식' },
    { key: 'mg',  name: '글자 합체' },
    { key: 'pic', name: '그림 보고 낱말 찾기' },
    { key: 'snd', name: '소리 듣고 낱말 찾기' },
    { key: 'rd',  name: '글자 읽고 그림 찾기' },
    { key: 'bt',  name: '받침 이해' },
    { key: 'ty',  name: '타자 입력' },
    { key: 'dic', name: '받아쓰기' },
    { key: 'sen', name: '문장 이해' }
  ];

  /* 어느 파일에서든 같은 규칙을 쓰도록 한 곳에서 내보낸다 */
  PKV2.josa = josa;
  PKV2.josaPart = josaPart;
  PKV2.hasJong = hasJong;

  PKV2.D = {
    CHO: CHO, JUNG: JUNG, JONG: JONG, ICHO: ICHO, IJUNG: IJUNG, IJONG: IJONG,
    syl: syl, split: split, isHangul: isHangul, syllables: syllables,
    josa: josa, josaPart: josaPart, hasJong: hasJong,
    STAGES: STAGES, JAMO: JAMO, JORDER: JORDER, JNAME: JNAME, JSOUND: JSOUND,
    VOWEL: VOWEL, VBASIC: VBASIC, VNAME: VNAME, VERTICAL: VERTICAL, HORIZONTAL: HORIZONTAL,
    VPAIRS: VPAIRS, VDIR: VDIR, JDIR_PAIRS: JDIR_PAIRS,
    W6_EASY: W6_EASY, W6_MID: W6_MID, W7_IMG: W7_IMG, W7_TEXT: W7_TEXT, W7_MERGE: W7_MERGE, C1_WORDS: C1_WORDS,
    SWAP_V: SWAP_V, SWAP_C: SWAP_C, MERGE: MERGE, SENT: SENT, SIMILAR: SIMILAR,
    PRAISE: PRAISE, PRAISE_TXT: PRAISE_TXT, FAMILY_DEFAULT: FAMILY_DEFAULT, NAME_EXPAND: NAME_EXPAND,
    AREAS: AREAS,
    /* 제안값 — 한 곳에서 관리 (PATCH 00) */
    TUNE: {
      adventureN: 6,
      advHp: 18,
      dmg: { PERFECT: 3, GOOD: 2, ASSISTED: 1, LEARNING: 1 },
      candy: { PERFECT: 2, GOOD: 1, ASSISTED: 1, LEARNING: 0 },
      ratio: [30, 40, 30],
      requeueGap: [3, 5],
      reviewDays: [1, 3, 7, 14, 30],
      challengeSec: 20,
      hintDelay: [0, 3, 5, 0, 0]
    }
  };
})();
