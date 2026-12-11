// Football banter in Tunisian darja, savage edition.
// Every entry is a pair: [Latin letters, Arabic script]. Add pairs freely: every list is picked at random.
// House rule: roast the football (skill, excuses, ego, lateness), not families, religion or bodies.
import { pick, shuffle } from '../../core/util.js';

// Nicknames by main position
export const NICK = {
  GK: [['El Poteau', 'البوتو'], ['Ghorbal FC', 'غربال FC'], ['Bab Bhar', 'باب بحر'], ['El Passoire', 'الباسوار'], ['Spider-Man mta3 Lidl', 'سبايدرمان متاع ليدل'], ['Yedin mta3 Zebda', 'يدين متاع زبدة'], ['El Gardien Fantôme', 'الڨارديان الشبح'], ['Moula el Cage Ma7loula', 'مولى الكاج المحلولة']],
  DEF: [['El 7ayt mta3 Carton', 'الحيط متاع الكرتون'], ['Bulldozer Bla Moteur', 'بولدوزر بلا موتور'], ['Ministre el Tackle', 'وزير التاكل'], ['El Douane', 'الديوانة'], ['Ramos mta3 el Marché', 'راموس متاع المارشي'], ['Kassar Sa9in', 'كسّار سيقان'], ['Ma Ykhalli 7atta Nmala', 'ما يخلّي حتى نملة']],
  ATT: [['Lionel Mechi', 'ليونيل مشى'], ['Cristiano Rou7ou', 'كريستيانو روحو'], ['Neymar el Tay7a', 'نيمار الطايحة'], ['Selfie Ronaldo', 'سيلفي رونالدو'], ['Mbappé mta3 el Louage', 'مبابي متاع اللواج'], ['Haaland bel Lablebi', 'هالاند باللبلابي'], ['Messi el Faux', 'ميسي الفو']],
};

// "Thing + title" combos for the other half of the nicknames
export const FOOD = [['Lablebi', 'لبلابي'], ['Brik', 'بريك'], ['Harissa', 'هريسة'], ['Kafteji', 'كفتاجي'], ['Bambalouni', 'بمبالوني'], ['Makroudh', 'مقروض'], ['Fricassé', 'فريكاسي'], ['Bsissa', 'بسيسة'], ['Chakchouka', 'شكشوكة'], ['Kaskrout', 'كسكروت'], ['Ojja', 'عجّة'], ['Merguez', 'مرقاز'], ['Bus TRANSTU', 'كار ترانستو'], ['Wifi', 'ويفي'], ['Batterie 2%', 'باتري 2%'], ['Louage', 'لواج'], ['Zombie', 'زومبي']];
export const TAG = [['Turbo', 'توربو'], ['Express', 'إكسبريس'], ['Bla Frein', 'بلا فران'], ['Dha3ef', 'ضعيف'], ['Périmé', 'بيريمي'], ['Fel Retard', 'في الروتار'], ['Ma7rou9', 'محروق'], ['Nucléaire', 'نووي'], ['Bla Batterie', 'بلا باتري'], ['Edition Limitée', 'إيديسيون ليميتي'], ['Mnaf5a', 'منفّخ'], ['Contrefaçon', 'كونتروفاسون']];

// Roasts, picked from the weak point
export const ROAST = {
  gk: [
    ['Gardien? Howa poteau zeyed, ama el poteau ychedd akther menou', 'ڨارديان؟ هو بوتو زايد، أما البوتو يشدّ أكثر منّو'],
    ['El koura todkhol w howa mazal y9ra fel météo', 'الكورة تدخل وهو مازال يقرا في الميتيو'],
    ['Ki tchoufou fel cage, ta3ref elli el match wfa', 'كي تشوفو في الكاج، تعرف اللي الماتش وفى'],
    ['Yedih ghorbal w mokhou passoire', 'يدّيه غربال ومخّو باسوار'],
    ['Ychedd el koura ken ki tji fi wejhou, bel ghalta', 'يشدّ الكورة كان كي تجي في وجهو، بالغلطة'],
  ],
  def: [
    ['Défense mta3ou kif el douane: kol chay yet3adda b 5 dinars', 'الديفونس متاعو كيف الديوانة: كل شي يتعدّى بخمسة دينارات'],
    ['Y3addi el attaquant w y9ollou "tfaddel ya si"', 'يعدّي الأتاكان ويقلّو «تفضّل يا سي»'],
    ['Tackle mta3ou ma y9assich 7atta nmala', 'التاكل متاعو ما يقصّش حتى نملة'],
    ['Ki yrakkah el défense, el gardien yebda yebki', 'كي يركّح الديفونس، الڨارديان يبدا يبكي'],
    ['Ydafe3 kif el 7ayt mta3 el carton: ychouf w ma ya3mel chay', 'يدافع كيف الحيط متاع الكرتون: يشوف وما يعمل شي'],
  ],
  att: [
    ['3omrou ma marka, el goal ychoufou ken fel selfie', 'عمرو ما ماركا، الڨول يشوفو كان في السيلفي'],
    ['Ychoot el koura tokhrej mel 7ouma w tarja3 fel sif', 'يشوّط الكورة تخرج من الحومة وترجع في الصيف'],
    ['Ken el goal 3la metre, y7awelha passe lel gardien', 'كان الڨول على متر، يحوّلها باس للڨارديان'],
    ['Attaquant ken fel FIFA, w zeda fel FIFA yghalbou el bot', 'أتاكان كان في الفيفا، وزادة في الفيفا يغلبو البوت'],
    ['Kol tir y5abbtou fel 9amar, el NASA tlawwej 3al kour mta3ou', 'كل تير يخبّطو في القمر، الناسا تلوّج على الكور متاعو'],
  ],
  star: [
    ['Ylaab mli7 ama ego mta3ou akbar men stade Radès', 'يلعب مليح أما الإيڨو متاعو أكبر من ستاد رادس'],
    ['Ya3mel goal w ya3mel célébration akther mel match lkol', 'يعمل ڨول ويعمل سيليبراسيون أكثر من الماتش الكل'],
    ['Y7seb rou7ou Messi, w s7abou y7sbouh Messi... mta3 el plage', 'يحسب روحو ميسي، وصحابو يحسبوه ميسي... متاع البلاج'],
    ['Bech ytaffi el 7arara, ya3ti el koura marra fel 3am', 'باش يطفّي الحرارة، يعطي الكورة مرّة في العام'],
  ],
  low: [
    ['Ja ken 3al kaskrout mta3 ba3d el match w el photo', 'جا كان على الكسكروت متاع بعد الماتش والفوتو'],
    ['Yji m3a99ab 45 d9i9a w howa elli yechki mel arbitre', 'يجي معقّب 45 دقيقة وهو اللي يشكي من الأربيتر'],
    ['Yejri 90 d9i9a kif bus TRANSTU: fel retard w fergh', 'يجري 90 دقيقة كيف كار ترانستو: في الروتار وفارغ'],
    ['Ylaab b chlaka w y9oul "el terrain mouch normal"', 'يلعب بشلاكة ويقول «التيران موش نورمال»'],
    ['Ken lmes el koura marra, yerja3 y7ottha story 3al Insta', 'كان لمس الكورة مرّة، يرجع يحطّها ستوري على الإنستا'],
    ['Yetsakhan 3 sé3at w ylaab 3 d9aye9 w yokhrej blessé', 'يتسخّن 3 سوايع ويلعب 3 دقايق ويخرج بليسي'],
  ],
  mid: [
    ['Kol match 3andou excuse jdida: sa9ou, sbabtou, el météo, el koura mnaf5a', 'كل ماتش عندو إكسكيز جديدة: ساقو، صبّاطو، الميتيو، الكورة منفّخة'],
    ['Yetkallem 3al tactique kif Guardiola w ylaab kif el kursi', 'يتكلّم على التاكتيك كيف ڨوارديولا ويلعب كيف الكرسي'],
    ['Y9oul "passi!" 50 marra w ki tjih ya3tiha lel adversaire', 'يقول «باسي!» 50 مرّة وكي تجيه يعطيها للخصم'],
    ['Dima "nkhallsek ba3d" fel terrain, w ba3d ma tchoufouch', 'ديما «نخلّصك بعد» في التيران، وبعد ما تشوفوش'],
    ['Ylaab mli7 ken ki ma ykounch fama 7ad ychouf', 'يلعب مليح كان كي ما يكونش فمّا حدّ يشوف'],
  ],
};

export const TEAMS = [['Chakchouka United', 'شكشوكة يونايتد'], ['Harissa Saint-Germain', 'هريسة سان جيرمان'], ['Real Lablebi', 'ريال لبلابي'], ['Inter Mlawi', 'إنتر ملاوي'], ['Kafteji City', 'كفتاجي سيتي'], ['Bambalouni Dortmund', 'بمبالوني دورتموند'], ['Atlético Makroudh', 'أتليتيكو مقروض'], ['Olympique Fricassé', 'أولمبيك فريكاسي'], ['Chlaka FC', 'شلاكة FC'], ['Retard United', 'روتار يونايتد'], ['Excuses City', 'إكسكيز سيتي'], ['Batterie 2% FC', 'باتري 2% FC'], ['Wifi Dha3ef SC', 'ويفي ضعيف SC'], ['Les Mnaf5in', 'المنفّخين'], ['Louage Express', 'لواج إكسبريس'], ['Bus TRANSTU Rovers', 'ترانستو روفرز'], ['Kaskrout Madrid', 'كسكروت مدريد'], ['Merguez Milan', 'مرقاز ميلان'], ['Zombies el 7ouma', 'زومبيز الحومة'], ['Taxi Jaune FC', 'تاكسي جون FC']];

/** Each function returns a pair [Latin, Arabic]; teams() returns two pairs. */
export function makeNames(position, overall) {
  return {
    nick(p) {
      if (Math.random() < 0.55) return pick(NICK[position(p)]);
      const f = pick(FOOD), t = pick(TAG);
      return [`${f[0]} ${t[0]}`, `${f[1]} ${t[1]}`];
    },
    roast(p) {
      const o = overall(p);
      if (o < 48) return pick(ROAST.low);
      if (Math.min(p.def, p.att) >= 72 && o >= 75) return pick(ROAST.star);
      if (position(p) !== 'GK' && p.gk < 35 && Math.random() < 0.35) return pick(ROAST.gk);
      const weak = p.def <= p.att ? 'def' : 'att';
      return p[weak] < 58 ? pick(ROAST[weak]) : o >= 78 ? pick(ROAST.star) : pick(ROAST.mid);
    },
    teams: () => shuffle(TEAMS).slice(0, 2),
  };
}
