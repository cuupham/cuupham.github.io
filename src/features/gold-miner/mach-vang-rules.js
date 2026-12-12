// Rules from the approved Mạch Vàng prototype.
export const kinds = {
  gold: { name:'Vàng', value:180, speed:145, colors:['#ffca58','#fff2a4','#f2a635','#bb6820','#8e481a'] },
  gem: { name:'Pha lê', value:320, speed:230, colors:['#67e4df','#ceffed','#40afa9','#298585','#1c5c65'] },
  rock: { name:'Đá', value:25, speed:94, colors:['#8c7779','#baa5a9','#715e62','#524449','#47353d'] }
};
export const maps = [
  [['gold',.23,.43,18],['gold',.49,.46,21],['gem',.70,.38,16],['rock',.34,.58,20],['rock',.62,.57,19],['gold',.14,.66,22],['gold',.82,.56,20],['gem',.56,.76,17],['rock',.25,.81,18],['gold',.76,.77,24]],
  [['gem',.26,.40,16],['gold',.51,.45,21],['rock',.70,.38,18],['gold',.34,.58,22],['rock',.62,.57,19],['rock',.14,.66,19],['gold',.82,.56,20],['gem',.56,.76,17],['gold',.23,.79,23],['gem',.77,.78,17]]
];
export const goals = [480,680,850];
export const duration = 45;
export const supplies = [
  { id:'rope', name:'Dây dự phòng', price:120, effect:'+1 lần cắt dây' },
  { id:'oil', name:'Dầu bôi tời', price:220, effect:'Kéo vật nhanh hơn 35%' },
  { id:'watch', name:'Đồng hồ bỏ túi', price:180, effect:'+10 giây đào' },
  { id:'dynamite', name:'Thuốc nổ', price:90, effect:'Phá đá đang kéo, thu móc nhanh' }
];
