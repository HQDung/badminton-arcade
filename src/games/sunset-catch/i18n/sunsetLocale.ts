import { viStages } from './viStages'
import { powers, type Power } from '../gameplay/fishingPowers.hot'
const vi: Record<string,string> = {
 ...viStages,
 'Lure two fish out of the roots':'Dụ hai con cá ra khỏi rễ cây',
 'Reveal fish behind coral':'Lộ cá phía sau san hô',
 'Light up your next two casts':'Chiếu sáng hai lượt thả tiếp theo',
 'Stop the current':'Chặn dòng nước',
 'Open the nearest ice gate':'Mở cổng băng gần nhất',
 'Cast 30% faster once':'Thả câu nhanh hơn 30% một lần',
 'Clear false reflections':'Xóa các bóng phản chiếu giả',
 'Open the nearest chest':'Mở rương gần nhất',
 'See two landing forecasts':'Xem hai dự báo vị trí hạ cánh',

 "Lotus Pond":"Ao sen", "Sunset Sea":"Biển hoàng hôn", "Wild River":"Sông hoang", "Night Bay":"Vịnh đêm",
 "Clear Sky":"Trời quang", "Tailwind":"Gió thuận", "Rain Shower":"Mưa rào", "Silver Mist":"Sương bạc",
 'Mirror Lake':'Hồ Gương','Twin Carp':'Cá chép song sinh',
 'Mudskipper':'Cá thòi lòi','Clownfish':'Cá hề','Jellyfish':'Sứa','Seahorse':'Cá ngựa','Catfish':'Cá trê','Cod':'Cá tuyết','Red Shrimp':'Tôm đỏ','Discus':'Cá đĩa','Hermit Crab':'Ốc mượn hồn','Lanternfish':'Cá đèn lồng','Flying Fish':'Cá chuồn','Prism Dart':'Cá phi tiêu lăng kính','Salmon':'Cá hồi','Meteor Fish':'Cá sao băng','Reed Barb':'Cá ngạnh lau','Fan Butterfly':'Cá bướm quạt','Sun Skipper':'Cá nhảy nắng',
 'Tap the glowing twin.':'Chạm cá song sinh có vòng sáng, bỏ qua cá mồi nhạt màu.',
 'Take photos':'Chụp ảnh','In a row':'Liên tiếp','Perfect catches':'Bắt chuẩn',
}
export function sunsetText(text: string, locale: string): string {
 if(locale !== 'vi') return text
 if(vi[text]) return vi[text]
 if(text.includes(' → ')) return text.split(' → ').map(part=>sunsetText(part,locale)).join(' → ')
 const pulls=text.match(/^(.*) (\d+) clean pulls\.$/)
 if(pulls) return sunsetText(pulls[1],locale)+' '+pulls[2]+' nhịp kéo chuẩn.'
 for(const [prefix, translated] of [['Catch ','Bắt '],['Land ','Kéo lên ']] as const)
  if(text.startsWith(prefix)) return translated+sunsetText(text.slice(prefix.length),locale)
 for(const [suffix,translated] of [[' streak',' liên tiếp'],[' rush',' tốc độ'],[' precision',' chính xác']] as const)
  if(text.endsWith(suffix)) return sunsetText(text.slice(0,-suffix.length),locale)+translated
 return text
}
const powerVi: Record<Power,readonly [string,string]>={
 extraTime:['Thêm giờ','Bắt được cộng 5 giây'],shield:['Khiên','Chặn một vật cản hoặc giữ chuỗi'],magnet:['Nam châm','Móc rộng hơn trong hai lượt thả'],fishFreeze:['Đóng băng cá','Đóng băng cá hoặc làm chậm boss trong 4 giây'],turbo:['Guồng tăng tốc','Thu dây nhanh gấp 3 trong 5 giây'],timeFreeze:['Dừng thời gian','Dừng đồng hồ trong 5 giây'],
}
export function sunsetPower(key: Power, locale: string) {
 return locale==='vi' ? {name:powerVi[key][0],hint:powerVi[key][1]} : powers[key]
}
