const themePicker = document.querySelector('#themePicker');
const themes = {
  5:['Hayal Defteri','Bir fikir çiz,','oyuna dönüştür!','Bugün defterinde hangi macera başlayacak?'],
  1:['Keşif Adası','Rotanı çiz,','oyuna yelken aç!','Bir oyun seç ve keşif yolculuğuna başla.'],
  2:['Piksel Parkı','Hazırsan','başlıyoruz!','Bir oyun seç, yeni bir rekor kır.'],
  3:['Okyanus Laboratuvarı','Derinlere','dalışa hazır mısın?','Okyanusun altında keşif görevleri seni bekliyor.'],
  4:['Orman Atölyesi','Merak et,','oyunla büyü!','Ağaç evin kapısı açık. Bugün ne keşfedeceksin?']
};
for(const id of [5,1,2,3,4]) themePicker.add(new Option(themes[id][0],id));
try {themePicker.value=localStorage.getItem('ob-theme')||5}catch{}
let themeSettings;
function paintTheme(s=themeSettings){
  themeSettings=s;
  const id=themePicker.value||'5';
  themePicker.value=id;
  document.body.classList.remove('t1','t2','t3','t4','t5');
  document.body.classList.add('t'+id);
  const [name,a,b,c]=themes[id];
  document.querySelector('.school').textContent=name.toLocaleUpperCase('tr');
  const custom=s&&(s.headline!=='Bilimden sanata,'||s.accent!=='oyunla keşfet!');
  const strong=document.createElement('strong');
  strong.textContent=custom?s.accent:b;
  hero.querySelector('h1').replaceChildren(custom?s.headline:a,document.createElement('br'),strong);
  intro.textContent=s&&s.intro!=='Öğrenci oyunlarını keşfet. Kendi fikrini tasarla, kodla ve cihazında dene.'?s.intro:c;
}
themePicker.onchange=()=>{paintTheme();try{localStorage.setItem('ob-theme',themePicker.value)}catch{}};
paintTheme();

const chooser=document.querySelector('#themeBox');
document.querySelector('#choose').onclick=()=>{
  if(!chooser.querySelector('.option')){
    for(const option of themePicker.options){
      const button=document.createElement('button');
      button.className='option';
      button.value=option.value;
      const preview=document.createElement('img');
      preview.alt='';
      preview.src='tema/'+option.value+'.webp';
      button.append(preview,option.text);
      button.onclick=()=>{
        themePicker.value=button.value;
        themePicker.onchange();
        chooser.close();
      };
      chooser.append(button);
    }
  }
  for(const item of chooser.querySelectorAll('.option'))
    item.setAttribute('aria-pressed',item.value===themePicker.value);
  chooser.showModal();
  chooser.querySelector('[aria-pressed=true]').focus();
};
chooser.onclick=e=>{
  const r=chooser.getBoundingClientRect();
  if(e.target===chooser && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) chooser.close();
};
