// Billard banter in Tunisian darja, savage edition.
// Every entry is a pair: [Latin letters, Arabic script]. Add pairs freely.
// House rule: roast the game (aim, excuses, ego, coffee bills), not families, religion or bodies.
import { pick, shuffle } from '../../core/util.js';

export const NICK = {
  AIM: [['Laser mta3 Lidl', 'ليزر متاع ليدل'], ['El Professeur Bla Diplôme', 'البروفيسور بلا ديبلوم'], ['Ronnie el Marsa', 'روني المرسى'], ['GPS Bla Réseau', 'GPS بلا ريزو'], ['Sniper el Café', 'سنايبر القهوة']],
  PWR: [['El Break Nucléaire', 'البريك النووي'], ['Ykassar el Triangle w el Table', 'يكسّر التريونڨل والطاولة'], ['Canon Bla Boulet', 'مدفع بلا كورة'], ['Moteur Louage', 'موتور لواج'], ['Hulk el Craie', 'هالك الكري']],
  SAFE: [['El Rusé', 'الروزي'], ['Mol el Snooker', 'مولى السنوكر'], ['El Ministre mta3 el Défense', 'وزير الديفونس'], ['El Tbal', 'الطبّال'], ['Fox mta3 el 7ouma', 'ثعلب الحومة']],
};
export const DRINK = [['Café Direct', 'قهوة ديريكت'], ['Capucin', 'كابوسان'], ['Thé Bel Bondok', 'تاي بالبوندق'], ['Citronnade', 'سيتروناد'], ['Express', 'إكسبريس'], ['Boga', 'بوڨا'], ['Chicha', 'شيشة'], ['Kaskrout', 'كسكروت']];
export const TAG = [['Turbo', 'توربو'], ['Bla Sokkor', 'بلا سكّر'], ['Bel Craie', 'بالكري'], ['Fel Retard', 'في الروتار'], ['Périmé', 'بيريمي'], ['Mnaf5a', 'منفّخ'], ['Contrefaçon', 'كونتروفاسون'], ['Bla Batterie', 'بلا باتري']];

export const ROAST = {
  aim: [
    ['Yaddrab el bidha w tod5ol el jeyb ken el bidha', 'يضرب البيضا وتدخل الجيب كان البيضا'],
    ['Y9arreb 10 d9aye9 w yghalet b metre', 'يقرّب 10 دقايق ويغلط بمتر'],
    ['Chra lunettes jdod, w el ghalta mazalet nafsha', 'شرا لينات جدد، والغلطة مازالت نفسها'],
    ['Ychoot w y9oul "el queue mo3wajja" kol mara', 'يشوّط ويقول «الكو معوجّة» كل مرّة'],
  ],
  power: [
    ['Break mta3ou ma y7arrek 7atta el ghobra', 'البريك متاعو ما يحرّك حتى الغبرة'],
    ['Yedrab b 7anniya kif yo9tol namous', 'يضرب بحنّية كيف يقتل ناموسة'],
    ['El kora ma tousel lel jeyb, ta9ef fel nos w tetfarrej', 'الكورة ما توصلش للجيب، توقف في النص وتتفرّج'],
  ],
  safety: [
    ['Ya3ti el table lel adversaire 3la tbsi kif el garçon', 'يعطي الطاولة للخصم على طبسي كيف الڨارسون'],
    ['Ma ya3refch chnowa snooker, y7sbou esm 7elwa', 'ما يعرفش شنوّة سنوكر، يحسبو اسم حلوى'],
    ['Kol tir ykhalli lel adversaire ballon fel jeyb mrayyech', 'كل تير يخلّي للخصم كورة في الجيب مريڨلة'],
  ],
  star: [
    ['Ykhalli el café lkol ytfarrej, w howa yetfarrej fi rou7ou akther', 'يخلّي القهوة الكل تتفرّج، وهو يتفرّج في روحو أكثر'],
    ['Ma ykhsserch ken ki y7eb ykhallas 3lik el café', 'ما يخسرش كان كي يحب يخلّص عليك القهوة'],
    ['Tarbiya mta3 café, diplôme mel tapis el akhdhar', 'تربية متاع قهاوي، ديبلوم من التابي الأخضر'],
  ],
  low: [
    ['Y7ott el craie akther mel tir', 'يحطّ الكري أكثر من التير'],
    ['Ja ken bech yechreb café 3la 7sab el khasser', 'جا كان باش يشرب قهوة على حساب الخاسر'],
    ['Yokhrej mel partie w howa ma lmasch el bidha', 'يخرج من البارتي وهو ما لمسش البيضا'],
    ['Ykhsser w ykhallas... la, ma ykhallasch, y9oul "nkhallsek ghodwa"', 'يخسر ويخلّص... لا، ما يخلّصش، يقول «نخلّصك غدوة»'],
  ],
  mid: [
    ['Yetkallem 3al tactique akther mel lo3b', 'يتكلّم على التاكتيك أكثر من اللعب'],
    ['Yerba7 mara w y7ottha story 3am kemel', 'يربح مرّة ويحطّها ستوري عام كامل'],
    ['Kol partie y9oul "a5er wa7da" w yokhrej ba3d 3 sé3at', 'كل بارتي يقول «آخر وحدة» ويخرج بعد 3 سوايع'],
  ],
};

export const TEAMS = [['Café Chkobba Club', 'نادي قهوة الشكبّة'], ['Les Rois du Tapis', 'ملوك التابي'], ['Queue de Kafteji', 'كو بالكفتاجي'], ['Jeyb Express', 'جيب إكسبريس'], ['Triangle Mloukhia', 'تريونڨل ملوخية'], ['Craie Bleue FC', 'كري بلو FC'], ['Snooker Sidi Bou', 'سنوكر سيدي بو'], ['Les Ministres du Break', 'وزراء البريك'], ['Capucin Masters', 'كابوسان ماسترز'], ['Nkhallsek Ghodwa FC', 'نخلّصك غدوة FC'], ['Bla Craie United', 'بلا كري يونايتد']];

/** Each function returns a pair [Latin, Arabic]; teams() returns two pairs. */
export function makeNames(position, overall) {
  return {
    nick(p) {
      if (Math.random() < 0.5) return pick(NICK[position(p)]);
      const d = pick(DRINK), t = pick(TAG);
      return [`${d[0]} ${t[0]}`, `${d[1]} ${t[1]}`];
    },
    roast(p) {
      const o = overall(p);
      if (o < 48) return pick(ROAST.low);
      if (o >= 78) return pick(ROAST.star);
      const weak = ['aim', 'power', 'safety'].reduce((w, k) => p[k] < p[w] ? k : w, 'aim');
      return p[weak] < 58 ? pick(ROAST[weak]) : pick(ROAST.mid);
    },
    teams: () => shuffle(TEAMS).slice(0, 2),
  };
}
