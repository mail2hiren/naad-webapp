/**
 * Ready-made patient advice in English, Hindi and Marathi, grouped by topic.
 * The doctor ticks what applies; the patient gets it in their language on a
 * printed sheet and in the patient app. Translations are plain, everyday
 * wording; a native speaker on the clinic team should review them before a
 * hospital goes live.
 */
export type Lang = 'en' | 'hi' | 'mr';
export const LANG_LABEL: Record<Lang, string> = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' };

export interface AdviceTopic { id: string; title: string; items: Record<Lang, string>[] }

export const ADVICE: AdviceTopic[] = [
  {
    id: 'knee', title: 'Knee pain / arthritis',
    items: [
      { en: 'Apply ice for 15 minutes, three times a day.', hi: 'दिन में तीन बार 15 मिनट बर्फ से सिकाई करें।', mr: 'दिवसातून तीन वेळा 15 मिनिटे बर्फाने शेक द्या.' },
      { en: 'Avoid sitting cross-legged, squatting and an Indian-style toilet.', hi: 'पालथी मारकर बैठना, उकड़ू बैठना और भारतीय शौचालय से बचें।', mr: 'मांडी घालून बसणे, उकिडवे बसणे आणि भारतीय शौचालय टाळा.' },
      { en: 'Do the knee exercises shown to you twice a day.', hi: 'बताए गए घुटने के व्यायाम दिन में दो बार करें।', mr: 'दाखवलेले गुडघ्याचे व्यायाम दिवसातून दोन वेळा करा.' },
      { en: 'Keep your weight under control; walk on level ground.', hi: 'वज़न नियंत्रित रखें; समतल ज़मीन पर चलें।', mr: 'वजन नियंत्रणात ठेवा; सपाट जमिनीवर चाला.' },
    ],
  },
  {
    id: 'back', title: 'Back pain',
    items: [
      { en: 'Do not lift heavy weights; bend your knees, not your back.', hi: 'भारी वज़न न उठाएँ; कमर नहीं, घुटने मोड़ें।', mr: 'जड वजन उचलू नका; कंबर नव्हे, गुडघे वाकवा.' },
      { en: 'Sleep on a firm mattress.', hi: 'सख़्त गद्दे पर सोएँ।', mr: 'कडक गादीवर झोपा.' },
      { en: 'Take a short walk every hour if you sit for long.', hi: 'लंबे समय बैठते हैं तो हर घंटे थोड़ा चलें।', mr: 'जास्त वेळ बसत असाल तर दर तासाला थोडे चाला.' },
      { en: 'Apply a warm pack for 15 minutes twice a day.', hi: 'दिन में दो बार 15 मिनट गरम सेंक करें।', mr: 'दिवसातून दोन वेळा 15 मिनिटे गरम शेक द्या.' },
    ],
  },
  {
    id: 'wound', title: 'Wound and stitches',
    items: [
      { en: 'Keep the dressing clean and dry; do not wet it while bathing.', hi: 'पट्टी साफ़ और सूखी रखें; नहाते समय गीली न करें।', mr: 'पट्टी स्वच्छ व कोरडी ठेवा; आंघोळ करताना ओली करू नका.' },
      { en: 'Come back if there is redness, pus, fever or more pain.', hi: 'लालिमा, मवाद, बुखार या दर्द बढ़ने पर तुरंत आएँ।', mr: 'लालसरपणा, पू, ताप किंवा वेदना वाढल्यास लगेच या.' },
      { en: 'Stitches will be removed on the date given.', hi: 'टाँके दी गई तारीख़ पर निकाले जाएँगे।', mr: 'टाके दिलेल्या तारखेला काढले जातील.' },
    ],
  },
  {
    id: 'plaster', title: 'Plaster / fracture',
    items: [
      { en: 'Keep the hand or leg raised on a pillow.', hi: 'हाथ या पैर तकिये पर ऊँचा रखें।', mr: 'हात किंवा पाय उशीवर उंच ठेवा.' },
      { en: 'Move your fingers or toes often.', hi: 'उँगलियाँ बार-बार हिलाते रहें।', mr: 'बोटे वारंवार हलवत राहा.' },
      { en: 'Come at once if fingers turn blue, numb or very painful.', hi: 'उँगलियाँ नीली, सुन्न या बहुत दर्द हों तो तुरंत आएँ।', mr: 'बोटे निळी, बधिर किंवा खूप दुखू लागल्यास लगेच या.' },
      { en: 'Do not wet the plaster or put anything inside it.', hi: 'प्लास्टर गीला न करें और अंदर कुछ न डालें।', mr: 'प्लास्टर ओले करू नका आणि आत काहीही घालू नका.' },
    ],
  },
  {
    id: 'meds', title: 'Medicines',
    items: [
      { en: 'Take painkillers after food.', hi: 'दर्द की दवा खाना खाने के बाद लें।', mr: 'वेदनाशामक औषध जेवणानंतर घ्या.' },
      { en: 'Complete the full course of antibiotics.', hi: 'एंटीबायोटिक का पूरा कोर्स करें।', mr: 'अँटिबायोटिकचा पूर्ण कोर्स करा.' },
      { en: 'Do not drive if the medicine makes you drowsy.', hi: 'दवा से नींद आए तो गाड़ी न चलाएँ।', mr: 'औषधाने झोप येत असल्यास वाहन चालवू नका.' },
    ],
  },
  {
    id: 'diabetes', title: 'Diabetes and blood pressure',
    items: [
      { en: 'Check your sugar as advised and bring the readings.', hi: 'बताए अनुसार शुगर जाँचें और रीडिंग साथ लाएँ।', mr: 'सांगितल्याप्रमाणे साखर तपासा आणि नोंदी सोबत आणा.' },
      { en: 'Less salt, sugar and fried food; more vegetables.', hi: 'नमक, चीनी और तला हुआ कम; सब्ज़ियाँ ज़्यादा।', mr: 'मीठ, साखर आणि तळलेले कमी; भाज्या जास्त.' },
      { en: 'Walk for 30 minutes every day.', hi: 'रोज़ 30 मिनट टहलें।', mr: 'रोज 30 मिनिटे चाला.' },
    ],
  },
  {
    id: 'rest', title: 'Rest and return',
    items: [
      { en: 'Rest the affected part for the days advised.', hi: 'बताए गए दिनों तक प्रभावित हिस्से को आराम दें।', mr: 'सांगितलेल्या दिवसांपर्यंत त्या भागाला विश्रांती द्या.' },
      { en: 'Come back for review on the date given, with your reports.', hi: 'दी गई तारीख़ पर अपनी रिपोर्ट के साथ दिखाने आएँ।', mr: 'दिलेल्या तारखेला आपल्या रिपोर्टसह तपासणीला या.' },
    ],
  },
];

/** Every advice item in one language, keyed `topic:index`, for showing what was chosen. */
export function adviceText(keys: string[], lang: Lang): string[] {
  return keys.map((k) => {
    const [t, i] = k.split(':');
    return ADVICE.find((a) => a.id === t)?.items[Number(i)]?.[lang] ?? '';
  }).filter(Boolean);
}
