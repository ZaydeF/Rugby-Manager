import {roll} from './development.ts';

const pool=(given:string,family:string)=>({given:[...new Set(given.split(' '))],family:[...new Set(family.split(' '))]});
const common=pool(
 'Archie Bennett Billy Brady Caleb Cameron Cooper Darcy Denzel Dougal Duncan Fergus Finlay Fraser George Griff Hamish Harlan Harry Hugo Jacob Jordan Kieran Lachlan Levi Louis Luka Mitchell Myles Nathan Ned Oscar Patrick Reid Rhys Rory Sam Sebastian Tate Theo Toby Will Xavier Zac Albert Anton Ashton Bryn Callum Campbell Chester Cody Dallas Dominic Elliot Fergus Fletcher Gabe Heath Hugh Hunter Jackson Jonty Joseph Kieran Lachie Lawrence Liam Luka Matt Ned Ollie Quinn Rhys Richie Ronan Seth Tate Theo Vincent Zachary Aidan Angus Archie Arlo Austin Bailey Beau Ben Blake Brock Caleb Cameron Carter Charlie Cole Connor Cooper Daniel Darcy Declan Dylan Eli Ethan Finn Flynn Fraser George Gus Hamish Harry Henry Hugo Isaac Jack Jacob James Jamie Jasper Joel Josh Jude Lachlan Leo Levi Liam Logan Louis Luke Mason Max Mitchell Nathan Noah Oliver Oscar Patrick Reuben Riley Ryan Sam Samuel Scott Sean Thomas Toby Tom Tyler Will Xavier Zac',
 'Ainsworth Aldridge Anderson Archer Armstrong Atkinson Bailey Barrett Bates Blackwell Boyd Bradford Brough Campbell Carr Carter Conway Cook Crawford Dawson Douglas Edwards Faulkner Field Fletcher Flynn Gilmore Grant Hall Hart Henderson Holmes Hunter Johnston Kelly King Lewis McAllister McDonald McIntyre McKay McLeod Morrison Murray Parker Preston Richardson Ross Ryan Scott Stevenson Sullivan Taylor Thompson Walsh Wilson Wood Allan Baxter Beattie Black Blake Boyd Cameron Carmichael Connolly Cullen Davidson Duncan Edmonds Forbes Fulton Gilmore Harper Hogg Jamieson Kerr Mackay McBride McIntyre McLeod Munro O’Connor O’Neill Paterson Sinclair Stevenson Sutherland Thomson Wallace Anderson Armstrong Baker Barrett Bell Bennett Blair Bolton Boyd Bradley Brooks Brown Campbell Clarke Collins Cook Cooper Crawford Davidson Dawson Dixon Douglas Edwards Elliott Ellis Evans Ferguson Fisher Fitzgerald Fletcher Ford Foster Fraser Gallagher Gibson Gordon Graham Grant Gray Green Hall Hamilton Harris Hayes Henderson Hill Hughes Hunt Jackson James Johnston Jones Kelly Kennedy Kerr King Lawson Lee Lewis Martin Mason Matthews McDonald McKenzie Miller Mitchell Moore Morgan Murphy Murray Nelson Parker Patterson Pearson Phillips Reid Richards Robertson Robinson Ross Russell Ryan Scott Shaw Smith Stewart Sullivan Taylor Thomas Thompson Turner Walker Wallace Ward Watson Webb White Williams Wilson Wood Wright Young');
const aotearoa=pool(
 'Aperahama Hamuera Hāpeta Hōri Kereama Kōwhai Manawa Māui Pāora Rāwiri Rūben Tāwhiri Tūrei Anaru Ari Ariki Hemi Hoani Hōne Ihaia Kahu Kauri Manaaki Mātene Mikaere Nikau Paora Pita Rawiri Riki Rongo Taika Tai Tama Tāne Teina Tū Wiremu',
 'Aho Eru Heke Henare Herewini Kereama Kingi Mahuta Matiu Mikaere Ngata Paki Parata Piripi Pōtiki Rangi Raukawa Rewi Ropata Tamati Te-Aho Te-Rangi Tipene Waka Walker Whaitiri Wihongi Winiata');
const fiji=pool(
 'Akapusi Elia Esala Iliesa Jope Kitione Kolinio Manasa Mosese Nemani Peceli Ratu Semi Sevuloni Suliasi Waisea Alifereti Apenisa Apisai Asaeli Eroni Epeli Filimoni Ilaitia Inia Isikeli Jone Josua Joeli Josefa Kaliopasi Kini Lasarusa Leone Levani Meli Mosese Nemani Peni Pita Ponipate Rusiate Samuela Semi Seru Setareki Simione Sireli Tevita Timoci Vilimoni Viliame Waisea',
 'Bale Bogidrau Cakau Cawanibuka Delaibau Driu Goneva Koroibete Kuridrani Mata Matavesi Mawi Mudu Nalawa Naituku Naivalu Nakarawa Nasilasila Navula Nawaqa Nayacalevu Radradra Ralulu Ratu Ravula Rokoduguni Rokosuka Sau Tawake Tuisova Tuivuna Vakaloloma Vola Vula Waqa Waqaniburotu Yaya');
const samoa=pool(
 'Afa Aleki Alofa Elia Fa’alavelave Iakopo Isaia Lalomilo Luteru Malaki Paulo Tavita Tima Ualesi Alapati Alesana Alex Fa’atoina Filipo Iosefa Izack Jordan Junior Laki Lima Manu Melani Mika Moana Pele Peter Pita Sam Sefanaia Sefo Sione Solomona Steven Talalelei Tasi Toa Vili',
 'Aiono Alo Asi Ata Fa’amausili Faumuina Fepulea’i Ioane Lam Latu Leota Luatua Manu Mapusua Mata’afa Nanai Paulo Pisi Savea Sopoaga Sua Taufua Tuala Tuilagi Tupuola Va’a Vaea Williams');
const tonga=pool(
 'Alipate Amanaki Atieli Fetu’u Halaifonua Inoke Kitione Lotu Maile Peni Samiuela Tane Ualesi Aisea Ben Daniel Feleti Finau Hosea Isileli Israel James Jason Kelepi Leka Loni Lopeti Malakai Manu Mele Mosese Nasi Paea Pita Salesi Semisi Siaosi Sione Taniela Tevita Tolu Uili Viliami',
 'Aki Fale Fifita Fonua Fotu Ha’angana Hala Halaifonua Katoa Langi Latu Manu Ma’afu Mafi Moala Mo’unga Pulu Taumoepeau Taukei’aho Taufu’i Tonganui Tu’itavake Tuitupou Tuipulotu Tupou Vaea Vaha Vea');
const mix:Record<string,typeof common[]>={
 'New Zealand':[common,common,common,common,aotearoa,aotearoa,samoa,tonga],
 Australia:[common,common,common,common,common,common,samoa,tonga,fiji],
 Fiji:[fiji],Samoa:[samoa],Tonga:[tonga]
};
const key=(s:string)=>s.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'');
export function namingDesk(seed:number,players:{name:string}[]){
 const used=new Set(players.map(p=>key(p.name))),families=new Set<string>(),firsts=new Set<string>();
 return (id:string,nation:string)=>{
  const pick=<T,>(list:T[],tag:string)=>list[Math.floor(roll(seed,id+':name:'+tag)*list.length)];
  const base=pick(mix[nation]??mix['New Zealand'],'pool');
  const source=base!==common&&roll(seed,id+':mixed')<.24?common:base;
  for(let i=0;;i++){
   const first=pick(source.given,'given'+i),last=pick(base.family,'family'+i);
   if(i<35&&(families.has(last)||firsts.has(first)))continue;
   const middle=i>=64?pick(common.given,'middle'+i)+' ':'';
   const name=first+' '+middle+last;
   if(first===last||used.has(key(name)))continue;
   used.add(key(name));families.add(last);firsts.add(first);return name;
  }
 };
}
