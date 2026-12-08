// Nhãn giữ dấu để hiển thị; khóa trên bàn chỉ bỏ khoảng trắng.
export function wordKey(label) {
  return label.toLocaleUpperCase('vi').replace(/\s+/gu, '').normalize('NFC');
}

export const THEMES = [
  {
    name: 'Đồ ăn',
    words: [
      'Phở', 'Cháo', 'Bánh mì', 'Bún bò', 'Xôi gấc', 'Bánh cuốn',
      'Cơm tấm', 'Gỏi cuốn', 'Mì Quảng', 'Bún riêu', 'Hủ tiếu', 'Bánh xèo',
      'Nem chua', 'Bắp rang', 'Bò kho', 'Chè sen', 'Rau luộc', 'Xôi vò',
    ],
  },
  {
    name: 'Con vật',
    words: [
      'Bồ câu', 'Hươu sao', 'Cá chép', 'Cá heo', 'Chim sẻ', 'Gấu trúc',
      'Hải cẩu', 'Con mèo', 'Con voi', 'Cú mèo', 'Con thỏ', 'Cá ngựa',
      'Bướm đêm', 'Bọ ngựa', 'Cánh cam', 'Cá sấu', 'Chim công', 'Ong mật',
    ],
  },
  {
    name: 'Quê hương',
    words: [
      'Bến đò', 'Lũy tre', 'Đồng lúa', 'Mái nhà', 'Đình làng', 'Giếng',
      'Đò ngang', 'Cầu tre', 'Mương', 'Vườn rau', 'Hàng cau', 'Đường đê',
      'Gốc đa', 'Cổng làng', 'Sân gạch', 'Hàng rào', 'Cánh đồng', 'Bờ ruộng',
    ],
  },
  {
    name: 'Trái cây',
    words: [
      'Xoài', 'Mận', 'Chôm chôm', 'Đu đủ', 'Dưa hấu', 'Sầu riêng',
      'Măng cụt', 'Dưa gang', 'Hồng giòn', 'Quýt', 'Bưởi', 'Mãng cầu',
      'Dâu tây', 'Kiwi', 'Mơ vàng', 'Cóc non', 'Lựu đỏ', 'Khế chua',
    ],
  },
  {
    name: 'Thiên nhiên',
    words: [
      'Mây', 'Núi', 'Sóng', 'Gió', 'Rừng', 'Nắng',
      'Cầu vồng', 'Mưa rào', 'Bình minh', 'Hoàng hôn', 'Sương mù', 'Sấm chớp',
      'Biển cả', 'Bãi cát', 'Dòng suối', 'Hạt sương', 'Ghềnh đá', 'Sông dài',
    ],
  },
];
