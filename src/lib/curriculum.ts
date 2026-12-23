// Structured Taiwan Mandarin path: basics → daily life in Taiwan → university → tech workplace.
// Static on purpose: offline, instant, no quota. Pinyin = Taiwan reading, one syllable per character.
// Meanings in English + Vietnamese; the app shows Vietnamese when that is the learner's native language.

export type CWord = { trad: string; pinyin: string; en: string; vi: string };
export type Pattern = { zh: string; pinyin: string; en: string; vi: string };
export type Unit = { id: string; level: number; title: string; zh: string; goal: string; words: CWord[]; patterns: Pattern[] };

export const LEVELS = ['Foundations', 'Daily life in Taiwan', 'University', 'Tech & career'];

const w = (trad: string, pinyin: string, en: string, vi: string): CWord => ({ trad, pinyin, en, vi });
const p = (zh: string, pinyin: string, en: string, vi: string): Pattern => ({ zh, pinyin, en, vi });

export const UNITS: Unit[] = [
  // ── Cấp 1 · Nền tảng
  {
    id: '1-1', level: 1, title: 'Greetings & introductions', zh: '打招呼', goal: 'Say hello, give your name and nationality.',
    words: [
      w('你好', 'nǐ hǎo', 'hello', 'xin chào'),
      w('謝謝', 'xiè xie', 'thank you', 'cảm ơn'),
      w('不客氣', 'bú kè qì', "you're welcome", 'không có gì'),
      w('名字', 'míng zì', 'name', 'tên'),
      w('老師', 'lǎo shī', 'teacher', 'giáo viên'),
      w('學生', 'xué shēng', 'student', 'học sinh, sinh viên'),
      w('越南人', 'yuè nán rén', 'Vietnamese (person)', 'người Việt Nam'),
      w('認識', 'rèn shì', 'to get to know', 'quen biết'),
    ],
    patterns: [p('我叫＿＿。', 'wǒ jiào ＿＿', 'My name is ＿＿.', 'Tôi tên là ＿＿.'), p('很高興認識你。', 'hěn gāo xìng rèn shì nǐ', 'Nice to meet you.', 'Rất vui được làm quen với bạn.')],
  },
  {
    id: '1-2', level: 1, title: 'Numbers & time', zh: '數字和時間', goal: 'Ask the time, say the date and weekday.',
    words: [
      w('一', 'yī', 'one', 'một'),
      w('二', 'èr', 'two', 'hai'),
      w('十', 'shí', 'ten', 'mười'),
      w('今天', 'jīn tiān', 'today', 'hôm nay'),
      w('明天', 'míng tiān', 'tomorrow', 'ngày mai'),
      w('星期', 'xīng qí', 'week; day of the week', 'tuần; thứ'),
      w('點', 'diǎn', "o'clock", 'giờ'),
      w('時間', 'shí jiān', 'time', 'thời gian'),
    ],
    patterns: [p('現在幾點？', 'xiàn zài jǐ diǎn', 'What time is it now?', 'Bây giờ là mấy giờ?'), p('今天星期幾？', 'jīn tiān xīng qí jǐ', 'What day is it today?', 'Hôm nay là thứ mấy?')],
  },
  {
    id: '1-3', level: 1, title: 'Food & drink', zh: '吃東西', goal: 'Order food, ask prices, compliment a dish.',
    words: [
      w('吃飯', 'chī fàn', 'to eat (a meal)', 'ăn cơm'),
      w('喝', 'hē', 'to drink', 'uống'),
      w('水', 'shuǐ', 'water', 'nước'),
      w('茶', 'chá', 'tea', 'trà'),
      w('好吃', 'hǎo chī', 'delicious', 'ngon'),
      w('早餐', 'zǎo cān', 'breakfast', 'bữa sáng'),
      w('餐廳', 'cān tīng', 'restaurant', 'nhà hàng'),
      w('多少錢', 'duō shǎo qián', 'how much (money)', 'bao nhiêu tiền'),
    ],
    patterns: [p('我想要一杯＿＿。', 'wǒ xiǎng yào yì bēi ＿＿', "I'd like a cup of ＿＿.", 'Tôi muốn một ly ＿＿.'), p('這個多少錢？', 'zhè ge duō shǎo qián', 'How much is this?', 'Cái này bao nhiêu tiền?')],
  },
  {
    id: '1-4', level: 1, title: 'Family & hobbies', zh: '家人和興趣', goal: 'Talk about your family and what you like.',
    words: [
      w('家人', 'jiā rén', 'family members', 'người nhà'),
      w('爸爸', 'bà ba', 'dad', 'bố'),
      w('媽媽', 'mā ma', 'mom', 'mẹ'),
      w('哥哥', 'gē ge', 'older brother', 'anh trai'),
      w('喜歡', 'xǐ huān', 'to like', 'thích'),
      w('音樂', 'yīn yuè', 'music', 'âm nhạc'),
      w('運動', 'yùn dòng', 'sports; exercise', 'thể thao'),
      w('看書', 'kàn shū', 'to read books', 'đọc sách'),
    ],
    patterns: [p('我喜歡＿＿。', 'wǒ xǐ huān ＿＿', 'I like ＿＿.', 'Tôi thích ＿＿.'), p('你有兄弟姊妹嗎？', 'nǐ yǒu xiōng dì zǐ mèi ma', 'Do you have any siblings?', 'Bạn có anh chị em không?')],
  },

  // ── Cấp 2 · Đời sống Đài Loan
  {
    id: '2-1', level: 2, title: 'Dorm life', zh: '宿舍生活', goal: 'Talk with roommates, ask about shared things.',
    words: [
      w('宿舍', 'sù shè', 'dormitory', 'ký túc xá'),
      w('室友', 'shì yǒu', 'roommate', 'bạn cùng phòng'),
      w('房間', 'fáng jiān', 'room', 'phòng'),
      w('洗衣機', 'xǐ yī jī', 'washing machine', 'máy giặt'),
      w('冷氣', 'lěng qì', 'air conditioner', 'máy lạnh'),
      w('垃圾', 'lè sè', 'garbage', 'rác'),
      w('安靜', 'ān jìng', 'quiet', 'yên tĩnh'),
      w('鑰匙', 'yào shi', 'key', 'chìa khoá'),
    ],
    patterns: [p('請問洗衣機在哪裡？', 'qǐng wèn xǐ yī jī zài nǎ lǐ', 'Excuse me, where is the washing machine?', 'Xin hỏi máy giặt ở đâu?'), p('可以小聲一點嗎？', 'kě yǐ xiǎo shēng yì diǎn ma', 'Could you keep it down a little?', 'Có thể nói nhỏ một chút không?')],
  },
  {
    id: '2-2', level: 2, title: 'Getting around', zh: '交通', goal: 'Take the MRT and bus, ask for directions and transfers.',
    words: [
      w('捷運', 'jié yùn', 'MRT', 'tàu điện MRT'),
      w('公車', 'gōng chē', 'bus', 'xe buýt'),
      w('悠遊卡', 'yōu yóu kǎ', 'EasyCard', 'thẻ EasyCard'),
      w('車站', 'chē zhàn', 'station', 'nhà ga, trạm'),
      w('腳踏車', 'jiǎo tà chē', 'bicycle', 'xe đạp'),
      w('計程車', 'jì chéng chē', 'taxi', 'taxi'),
      w('轉車', 'zhuǎn chē', 'to transfer', 'chuyển tuyến'),
      w('出口', 'chū kǒu', 'exit', 'lối ra'),
    ],
    patterns: [p('到＿＿要坐哪一線？', 'dào ＿＿ yào zuò nǎ yí xiàn', 'Which line goes to ＿＿?', 'Đến ＿＿ thì đi tuyến nào?'), p('下一站是＿＿。', 'xià yí zhàn shì ＿＿', 'The next station is ＿＿.', 'Ga tiếp theo là ＿＿.')],
  },
  {
    id: '2-3', level: 2, title: 'Shopping & convenience stores', zh: '便利商店', goal: 'Buy things, pay, ask to heat up food.',
    words: [
      w('便利商店', 'biàn lì shāng diàn', 'convenience store', 'cửa hàng tiện lợi'),
      w('袋子', 'dài zi', 'bag', 'túi'),
      w('發票', 'fā piào', 'receipt (uniform invoice)', 'hoá đơn'),
      w('便宜', 'pián yí', 'cheap', 'rẻ'),
      w('貴', 'guì', 'expensive', 'đắt'),
      w('付錢', 'fù qián', 'to pay', 'trả tiền'),
      w('信用卡', 'xìn yòng kǎ', 'credit card', 'thẻ tín dụng'),
      w('微波', 'wéi bō', 'to microwave', 'hâm bằng lò vi sóng'),
    ],
    patterns: [p('需要袋子嗎？', 'xū yào dài zi ma', 'Do you need a bag?', 'Có cần túi không?'), p('可以幫我微波嗎？', 'kě yǐ bāng wǒ wéi bō ma', 'Could you microwave this for me?', 'Có thể hâm nóng giúp tôi không?')],
  },
  {
    id: '2-4', level: 2, title: 'Health & seeing a doctor', zh: '看醫生', goal: 'Describe symptoms, register at a clinic.',
    words: [
      w('醫院', 'yī yuàn', 'hospital', 'bệnh viện'),
      w('醫生', 'yī shēng', 'doctor', 'bác sĩ'),
      w('感冒', 'gǎn mào', 'cold (illness)', 'cảm cúm'),
      w('發燒', 'fā shāo', 'fever', 'sốt'),
      w('頭痛', 'tóu tòng', 'headache', 'đau đầu'),
      w('藥', 'yào', 'medicine', 'thuốc'),
      w('健保卡', 'jiàn bǎo kǎ', 'health insurance card', 'thẻ bảo hiểm y tế'),
      w('掛號', 'guà hào', 'to register (at a clinic)', 'đăng ký khám'),
    ],
    patterns: [p('我覺得不舒服。', 'wǒ jué de bù shū fú', "I don't feel well.", 'Tôi thấy không khoẻ.'), p('我要掛號。', 'wǒ yào guà hào', "I'd like to register for a consultation.", 'Tôi muốn đăng ký khám.')],
  },

  // ── Cấp 3 · Đại học
  {
    id: '3-1', level: 3, title: 'Classes & professors', zh: '上課', goal: 'Ask questions in class, request leave, talk with professors.',
    words: [
      w('教授', 'jiào shòu', 'professor', 'giáo sư'),
      w('上課', 'shàng kè', 'to attend class', 'lên lớp'),
      w('教室', 'jiào shì', 'classroom', 'phòng học'),
      w('問題', 'wèn tí', 'question; problem', 'câu hỏi; vấn đề'),
      w('同學', 'tóng xué', 'classmate', 'bạn học'),
      w('筆記', 'bǐ jì', 'notes', 'ghi chép'),
      w('請假', 'qǐng jià', 'to ask for leave', 'xin nghỉ'),
      w('聽懂', 'tīng dǒng', 'to understand (by listening)', 'nghe hiểu'),
    ],
    patterns: [p('教授，我有一個問題。', 'jiào shòu wǒ yǒu yí ge wèn tí', 'Professor, I have a question.', 'Thưa giáo sư, em có một câu hỏi.'), p('可以再說一次嗎？', 'kě yǐ zài shuō yí cì ma', 'Could you say that again?', 'Có thể nói lại một lần nữa không?')],
  },
  {
    id: '3-2', level: 3, title: 'Homework & exams', zh: '作業和考試', goal: 'Ask about deadlines, talk about grades and studying.',
    words: [
      w('作業', 'zuò yè', 'homework', 'bài tập'),
      w('考試', 'kǎo shì', 'exam', 'kỳ thi'),
      w('報告', 'bào gào', 'report', 'báo cáo'),
      w('期中考', 'qí zhōng kǎo', 'midterm exam', 'thi giữa kỳ'),
      w('成績', 'chéng jī', 'grade', 'điểm số'),
      w('截止', 'jié zhǐ', 'deadline', 'hạn chót'),
      w('準備', 'zhǔn bèi', 'to prepare', 'chuẩn bị'),
      w('複習', 'fù xí', 'to review', 'ôn tập'),
    ],
    patterns: [p('作業什麼時候要交？', 'zuò yè shén me shí hòu yào jiāo', 'When is the homework due?', 'Khi nào phải nộp bài tập?'), p('我在準備考試。', 'wǒ zài zhǔn bèi kǎo shì', "I'm preparing for an exam.", 'Tôi đang chuẩn bị thi.')],
  },
  {
    id: '3-3', level: 3, title: 'In the lab', zh: '實驗室', goal: 'Use instruments, report data to senior students.',
    words: [
      w('實驗室', 'shí yàn shì', 'laboratory', 'phòng thí nghiệm'),
      w('儀器', 'yí qì', 'instrument', 'thiết bị đo'),
      w('示波器', 'shì bō qì', 'oscilloscope', 'máy hiện sóng'),
      w('電源', 'diàn yuán', 'power supply', 'nguồn điện'),
      w('測量', 'cè liáng', 'to measure', 'đo lường'),
      w('數據', 'shù jù', 'data', 'số liệu'),
      w('學長', 'xué zhǎng', 'senior student', 'đàn anh'),
      w('開會', 'kāi huì', 'to have a meeting', 'họp'),
    ],
    patterns: [p('這台示波器怎麼用？', 'zhè tái shì bō qì zěn me yòng', 'How do you use this oscilloscope?', 'Máy hiện sóng này dùng thế nào?'), p('我把數據整理好了。', 'wǒ bǎ shù jù zhěng lǐ hǎo le', "I've organized the data.", 'Tôi đã sắp xếp số liệu xong rồi.')],
  },
  {
    id: '3-4', level: 3, title: 'Programming & computers', zh: '寫程式', goal: 'Talk about software, hardware, networks and compiling.',
    words: [
      w('電腦', 'diàn nǎo', 'computer', 'máy tính'),
      w('程式', 'chéng shì', 'program', 'chương trình'),
      w('軟體', 'ruǎn tǐ', 'software', 'phần mềm'),
      w('硬體', 'yìng tǐ', 'hardware', 'phần cứng'),
      w('網路', 'wǎng lù', 'internet; network', 'mạng'),
      w('資料', 'zī liào', 'data; information', 'dữ liệu, tài liệu'),
      w('編譯', 'biān yì', 'to compile', 'biên dịch'),
      w('下載', 'xià zài', 'to download', 'tải xuống'),
    ],
    patterns: [p('我在寫程式。', 'wǒ zài xiě chéng shì', "I'm writing code.", 'Tôi đang viết chương trình.'), p('網路斷了。', 'wǎng lù duàn le', 'The internet is down.', 'Mạng bị mất rồi.')],
  },

  // ── Cấp 4 · Kỹ thuật & sự nghiệp
  {
    id: '4-1', level: 4, title: 'Electronics & embedded systems', zh: '嵌入式系統', goal: 'Talk about circuits, components and firmware.',
    words: [
      w('電路', 'diàn lù', 'circuit', 'mạch điện'),
      w('電阻', 'diàn zǔ', 'resistor', 'điện trở'),
      w('電壓', 'diàn yā', 'voltage', 'điện áp'),
      w('感測器', 'gǎn cè qì', 'sensor', 'cảm biến'),
      w('韌體', 'rèn tǐ', 'firmware', 'firmware'),
      w('微控制器', 'wéi kòng zhì qì', 'microcontroller', 'vi điều khiển'),
      w('焊接', 'hàn jiē', 'to solder', 'hàn'),
      w('電路板', 'diàn lù bǎn', 'circuit board', 'bo mạch'),
    ],
    patterns: [p('這個感測器的電壓是多少？', 'zhè ge gǎn cè qì de diàn yā shì duō shǎo', "What's the voltage of this sensor?", 'Điện áp của cảm biến này là bao nhiêu?'), p('我要更新韌體。', 'wǒ yào gēng xīn rèn tǐ', 'I need to update the firmware.', 'Tôi cần cập nhật firmware.')],
  },
  {
    id: '4-2', level: 4, title: 'Debugging & bug reports', zh: '除錯', goal: 'Describe a bug, its cause and the fix.',
    words: [
      w('除錯', 'chú cuò', 'to debug', 'gỡ lỗi'),
      w('錯誤', 'cuò wù', 'error', 'lỗi'),
      w('當機', 'dàng jī', 'to crash', 'treo máy'),
      w('測試', 'cè shì', 'to test', 'kiểm thử'),
      w('原因', 'yuán yīn', 'cause', 'nguyên nhân'),
      w('解決', 'jiě jué', 'to solve', 'giải quyết'),
      w('版本', 'bǎn běn', 'version', 'phiên bản'),
      w('重新開機', 'chóng xīn kāi jī', 'to reboot', 'khởi động lại'),
    ],
    patterns: [p('程式一直當機。', 'chéng shì yì zhí dàng jī', 'The program keeps crashing.', 'Chương trình cứ bị treo.'), p('我找到問題的原因了。', 'wǒ zhǎo dào wèn tí de yuán yīn le', "I've found the cause of the problem.", 'Tôi đã tìm ra nguyên nhân của vấn đề.')],
  },
  {
    id: '4-3', level: 4, title: 'Meetings & presentations', zh: '開會報告', goal: 'Report progress, discuss, make suggestions.',
    words: [
      w('會議', 'huì yì', 'meeting', 'cuộc họp'),
      w('簡報', 'jiǎn bào', 'presentation (slides)', 'bài thuyết trình'),
      w('進度', 'jìn dù', 'progress', 'tiến độ'),
      w('討論', 'tǎo lùn', 'to discuss', 'thảo luận'),
      w('建議', 'jiàn yì', 'suggestion', 'đề xuất'),
      w('計畫', 'jì huà', 'plan', 'kế hoạch'),
      w('負責', 'fù zé', 'to be responsible for', 'phụ trách'),
      w('結論', 'jié lùn', 'conclusion', 'kết luận'),
    ],
    patterns: [p('我來報告一下進度。', 'wǒ lái bào gào yí xià jìn dù', 'Let me give a quick progress update.', 'Tôi xin báo cáo tiến độ một chút.'), p('你有什麼建議嗎？', 'nǐ yǒu shén me jiàn yì ma', 'Do you have any suggestions?', 'Bạn có đề xuất gì không?')],
  },
  {
    id: '4-4', level: 4, title: 'Job interviews', zh: '面試', goal: 'Present your experience and strengths, ask about the job.',
    words: [
      w('面試', 'miàn shì', 'interview', 'phỏng vấn'),
      w('工作', 'gōng zuò', 'job; work', 'công việc'),
      w('經驗', 'jīng yàn', 'experience', 'kinh nghiệm'),
      w('履歷', 'lǚ lì', 'résumé', 'sơ yếu lý lịch'),
      w('公司', 'gōng sī', 'company', 'công ty'),
      w('工程師', 'gōng chéng shī', 'engineer', 'kỹ sư'),
      w('薪水', 'xīn shuǐ', 'salary', 'lương'),
      w('優點', 'yōu diǎn', 'strength', 'điểm mạnh'),
    ],
    patterns: [p('我有兩年的工作經驗。', 'wǒ yǒu liǎng nián de gōng zuò jīng yàn', 'I have two years of work experience.', 'Tôi có hai năm kinh nghiệm làm việc.'), p('我對這份工作很有興趣。', 'wǒ duì zhè fèn gōng zuò hěn yǒu xìng qù', "I'm very interested in this job.", 'Tôi rất hứng thú với công việc này.')],
  },
];

export const unitById = (id: string) => UNITS.find((u) => u.id === id);

/** Curriculum items carry English + Vietnamese; show the learner's own language when we have it. */
export const localMeaning = (x: { en: string; vi: string }, native: string) => (native === 'vi' ? x.vi : x.en);
