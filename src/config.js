// Конфигурация уровней, эволюционных цепочек и физических параметров DropTop

export const COSMO_TIERS = [
  { id: 0, name: 'Астероид', radius: 18, score: 2, baseColor: '#7a706b', accentColor: '#524b47', glowColor: 'rgba(122, 112, 107, 0.4)' },
  { id: 1, name: 'Луна', radius: 25, score: 4, baseColor: '#b8c0c8', accentColor: '#8a949f', glowColor: 'rgba(184, 192, 200, 0.4)' },
  { id: 2, name: 'Меркурий', radius: 33, score: 8, baseColor: '#cfa26e', accentColor: '#9f7645', glowColor: 'rgba(207, 162, 110, 0.4)' },
  { id: 3, name: 'Марс', radius: 42, score: 16, baseColor: '#d65430', accentColor: '#962b10', glowColor: 'rgba(214, 84, 48, 0.4)' },
  { id: 4, name: 'Венера', radius: 52, score: 32, baseColor: '#e8c15a', accentColor: '#b58e2a', glowColor: 'rgba(232, 193, 90, 0.4)' },
  { id: 5, name: 'Земля', radius: 63, score: 64, baseColor: '#2b8ad6', accentColor: '#48b855', glowColor: 'rgba(43, 138, 214, 0.45)' },
  { id: 6, name: 'Нептун', radius: 75, score: 128, baseColor: '#3250df', accentColor: '#1c2ea6', glowColor: 'rgba(50, 80, 223, 0.45)' },
  { id: 7, name: 'Уран', radius: 88, score: 256, baseColor: '#41d3d6', accentColor: '#9beef0', ring: true, glowColor: 'rgba(65, 211, 214, 0.5)' },
  { id: 8, name: 'Сатурн', radius: 101, score: 512, baseColor: '#e0b870', accentColor: '#ad873f', ring: true, glowColor: 'rgba(224, 184, 112, 0.5)' },
  { id: 9, name: 'Юпитер', radius: 115, score: 1024, baseColor: '#ea580c', accentColor: '#c2410c', stripes: true, glowColor: 'rgba(234, 88, 12, 0.55)' },
  { id: 10, name: 'Сверхновая', radius: 128, score: 2048, baseColor: '#fbbf24', accentColor: '#f59e0b', sun: true, glowColor: 'rgba(251, 191, 36, 0.65)' }
];

export const GARAGE_TIERS = [
  { id: 0, name: 'Лада', radius: 18, score: 2, baseColor: '#e2d9c8', accentColor: '#d4b886', glowColor: 'rgba(212, 184, 134, 0.45)' },
  { id: 1, name: 'Форд', radius: 25, score: 4, baseColor: '#2563eb', accentColor: '#1d4ed8', glowColor: 'rgba(37, 99, 235, 0.45)' },
  { id: 2, name: 'Хёндай', radius: 33, score: 8, baseColor: '#94a3b8', accentColor: '#64748b', glowColor: 'rgba(148, 163, 184, 0.45)' },
  { id: 3, name: 'Тойота', radius: 42, score: 16, baseColor: '#f8fafc', accentColor: '#e2e8f0', glowColor: 'rgba(241, 245, 249, 0.5)' },
  { id: 4, name: 'Лексус', radius: 52, score: 32, baseColor: '#eab308', accentColor: '#ca8a04', glowColor: 'rgba(234, 179, 8, 0.5)' },
  { id: 5, name: 'БМВ', radius: 63, score: 64, baseColor: '#0284c7', accentColor: '#0369a1', glowColor: 'rgba(2, 132, 199, 0.5)' },
  { id: 6, name: 'Мерседес', radius: 75, score: 128, baseColor: '#cbd5e1', accentColor: '#94a3b8', glowColor: 'rgba(226, 232, 240, 0.55)' },
  { id: 7, name: 'Порше', radius: 88, score: 256, baseColor: '#ca8a04', accentColor: '#a16207', glowColor: 'rgba(202, 138, 4, 0.55)' },
  { id: 8, name: 'Феррари', radius: 101, score: 512, baseColor: '#dc2626', accentColor: '#b91c1c', glowColor: 'rgba(220, 38, 38, 0.6)' },
  { id: 9, name: 'Ламборгини', radius: 115, score: 1024, baseColor: '#84cc16', accentColor: '#65a30d', glowColor: 'rgba(132, 204, 22, 0.6)' },
  { id: 10, name: 'Бугатти', radius: 128, score: 2048, baseColor: '#f59e0b', accentColor: '#d97706', glowColor: 'rgba(245, 158, 11, 0.7)' }
];

// Вырезанные по альфа-контуру полигональные и составные коллайдеры для фруктов
export const FRUIT_TIERS = [
  {
    id: 0, name: 'Черника', radius: 18, score: 2,
    baseColor: '#3b82f6', accentColor: '#1d4ed8', glowColor: 'rgba(59, 130, 246, 0.45)',
    vertices: [{ x: -0.976, y: -0.09 }, { x: -0.865, y: -0.459 }, { x: -0.578, y: -0.767 }, { x: -0.209, y: -0.923 }, { x: 0.205, y: -0.923 }, { x: 0.513, y: -0.808 }, { x: 0.771, y: -0.582 }, { x: 0.964, y: -0.148 }, { x: 0.972, y: -0.066 }, { x: 0.906, y: 0.34 }, { x: 0.738, y: 0.611 }, { x: 0.23, y: 0.919 }, { x: 0.119, y: 0.939 }, { x: -0.242, y: 0.919 }, { x: -0.775, y: 0.591 }, { x: -0.911, y: 0.365 }]
  },
  {
    id: 1, name: 'Вишня', radius: 25, score: 4,
    baseColor: '#dc2626', accentColor: '#991b1b', glowColor: 'rgba(220, 38, 38, 0.45)',
    vertexParts: [
      [{ x: -0.751, y: 0.271 }, { x: -0.681, y: 0.053 }, { x: -0.496, y: -0.131 }, { x: -0.172, y: -0.213 }, { x: 0.287, y: -0.172 }, { x: 0.513, y: 0.021 }, { x: 0.582, y: 0.213 }, { x: 0.57, y: 0.472 }, { x: 0.406, y: 0.767 }, { x: 0.185, y: 0.923 }, { x: -0.021, y: 0.976 }, { x: -0.139, y: 0.976 }, { x: -0.418, y: 0.89 }, { x: -0.71, y: 0.546 }],
      [{ x: -0.107, y: -0.849 }, { x: -0.09, y: -0.857 }, { x: -0.029, y: -0.849 }, { x: -0.012, y: -0.841 }, { x: 0.062, y: -0.796 }, { x: 0.062, y: -0.185 }, { x: -0.107, y: -0.185 }],
      [{ x: 0.025, y: -0.726 }, { x: 0.152, y: -0.902 }, { x: 0.275, y: -0.964 }, { x: 0.349, y: -0.98 }, { x: 0.472, y: -0.972 }, { x: 0.701, y: -0.874 }, { x: 0.746, y: -0.837 }, { x: 0.734, y: -0.816 }, { x: 0.496, y: -0.615 }, { x: 0.357, y: -0.57 }]
    ]
  },
  {
    id: 2, name: 'Клубника', radius: 33, score: 8,
    baseColor: '#ef4444', accentColor: '#b91c1c', glowColor: 'rgba(239, 68, 68, 0.45)',
    vertexParts: [
      [{ x: -0.824, y: -0.041 }, { x: -0.792, y: -0.25 }, { x: -0.357, y: -0.906 }, { x: -0.295, y: -0.964 }, { x: 0.816, y: -0.525 }, { x: 0.771, y: 0.172 }, { x: 0.685, y: 0.361 }, { x: 0.451, y: 0.64 }, { x: 0.201, y: 0.861 }, { x: 0.008, y: 0.96 }, { x: -0.07, y: 0.976 }, { x: -0.209, y: 0.968 }, { x: -0.349, y: 0.906 }, { x: -0.5, y: 0.738 }, { x: -0.664, y: 0.463 }, { x: -0.792, y: 0.164 }],
      [{ x: -0.365, y: -0.886 }, { x: -0.349, y: -0.923 }, { x: -0.316, y: -0.956 }, { x: 0.357, y: -0.98 }, { x: 0.406, y: -0.98 }, { x: 0.463, y: -0.939 }, { x: 0.812, y: -0.529 }, { x: 0.812, y: -0.463 }, { x: 0.804, y: -0.443 }, { x: 0.792, y: -0.427 }, { x: 0.168, y: -0.427 }, { x: -0.308, y: -0.546 }]
    ]
  },
  {
    id: 3, name: 'Слива', radius: 42, score: 16,
    baseColor: '#9333ea', accentColor: '#6b21a8', glowColor: 'rgba(147, 51, 234, 0.5)',
    vertexParts: [
      [{ x: -0.882, y: 0.066 }, { x: -0.808, y: -0.254 }, { x: -0.685, y: -0.451 }, { x: -0.41, y: -0.66 }, { x: 0.381, y: -0.751 }, { x: 0.755, y: -0.291 }, { x: 0.833, y: 0.041 }, { x: 0.812, y: 0.287 }, { x: 0.681, y: 0.595 }, { x: 0.451, y: 0.837 }, { x: 0.185, y: 0.96 }, { x: 0.078, y: 0.976 }, { x: -0.34, y: 0.911 }, { x: -0.546, y: 0.808 }, { x: -0.779, y: 0.521 }, { x: -0.853, y: 0.324 }],
      [{ x: -0.291, y: -0.701 }, { x: 0.234, y: -0.964 }, { x: 0.316, y: -0.98 }, { x: 0.402, y: -0.98 }, { x: 0.525, y: -0.952 }, { x: 0.632, y: -0.894 }, { x: 0.783, y: -0.751 }, { x: 0.849, y: -0.628 }, { x: 0.878, y: -0.554 }, { x: 0.865, y: -0.496 }]
    ]
  },
  {
    id: 4, name: 'Абрикос', radius: 52, score: 32,
    baseColor: '#f97316', accentColor: '#c2410c', glowColor: 'rgba(249, 115, 22, 0.5)',
    vertexParts: [
      [{ x: -0.894, y: 0.0 }, { x: -0.833, y: -0.267 }, { x: -0.742, y: -0.439 }, { x: -0.566, y: -0.632 }, { x: -0.287, y: -0.751 }, { x: -0.201, y: -0.759 }, { x: 0.89, y: -0.673 }, { x: 0.82, y: 0.324 }, { x: 0.677, y: 0.619 }, { x: 0.443, y: 0.845 }, { x: 0.152, y: 0.968 }, { x: 0.098, y: 0.976 }, { x: -0.103, y: 0.96 }, { x: -0.619, y: 0.726 }, { x: -0.759, y: 0.554 }, { x: -0.857, y: 0.332 }],
      [{ x: -0.164, y: -0.759 }, { x: -0.037, y: -0.865 }, { x: 0.377, y: -0.98 }, { x: 0.459, y: -0.98 }, { x: 0.677, y: -0.911 }, { x: 0.812, y: -0.796 }, { x: 0.89, y: -0.664 }, { x: 0.591, y: -0.599 }, { x: 0.488, y: -0.587 }, { x: 0.316, y: -0.595 }]
    ]
  },
  {
    id: 5, name: 'Яблоко', radius: 63, score: 64,
    baseColor: '#22c55e', accentColor: '#15803d', glowColor: 'rgba(34, 197, 94, 0.5)',
    vertexParts: [
      [{ x: -0.952, y: -0.045 }, { x: -0.87, y: -0.353 }, { x: -0.664, y: -0.599 }, { x: -0.172, y: -0.861 }, { x: 0.792, y: -0.849 }, { x: 0.947, y: -0.066 }, { x: 0.947, y: 0.033 }, { x: 0.89, y: 0.308 }, { x: 0.788, y: 0.521 }, { x: 0.541, y: 0.816 }, { x: 0.435, y: 0.894 }, { x: 0.176, y: 0.976 }, { x: -0.349, y: 0.947 }, { x: -0.554, y: 0.837 }, { x: -0.755, y: 0.623 }, { x: -0.894, y: 0.353 }],
      [{ x: -0.291, y: -0.73 }, { x: -0.172, y: -0.886 }, { x: 0.328, y: -0.98 }, { x: 0.484, y: -0.98 }, { x: 0.632, y: -0.935 }, { x: 0.796, y: -0.845 }, { x: 0.796, y: -0.796 }, { x: 0.316, y: -0.582 }, { x: 0.283, y: -0.578 }, { x: 0.029, y: -0.582 }]
    ]
  },
  {
    id: 6, name: 'Апельсин', radius: 75, score: 128,
    baseColor: '#ea580c', accentColor: '#9a3412', glowColor: 'rgba(234, 88, 12, 0.55)',
    vertexParts: [
      [{ x: -0.906, y: 0.045 }, { x: -0.857, y: -0.172 }, { x: -0.336, y: -0.906 }, { x: -0.304, y: -0.931 }, { x: 0.902, y: -0.402 }, { x: 0.865, y: 0.32 }, { x: 0.804, y: 0.488 }, { x: 0.673, y: 0.677 }, { x: 0.48, y: 0.841 }, { x: 0.193, y: 0.956 }, { x: 0.062, y: 0.976 }, { x: -0.152, y: 0.968 }, { x: -0.32, y: 0.927 }, { x: -0.595, y: 0.771 }, { x: -0.779, y: 0.566 }, { x: -0.878, y: 0.357 }],
      [{ x: -0.291, y: -0.935 }, { x: 0.205, y: -0.98 }, { x: 0.365, y: -0.972 }, { x: 0.492, y: -0.931 }, { x: 0.644, y: -0.837 }, { x: 0.796, y: -0.656 }, { x: 0.898, y: -0.406 }, { x: 0.886, y: -0.369 }, { x: -0.115, y: -0.488 }, { x: -0.176, y: -0.509 }]
    ]
  },
  {
    id: 7, name: 'Грейпфрут', radius: 88, score: 256,
    baseColor: '#f43f5e', accentColor: '#be123c', glowColor: 'rgba(244, 63, 94, 0.55)',
    vertices: [{ x: -0.939, y: 0.029 }, { x: -0.829, y: -0.369 }, { x: -0.681, y: -0.57 }, { x: -0.139, y: -0.98 }, { x: 0.308, y: -0.952 }, { x: 0.546, y: -0.882 }, { x: 0.783, y: -0.652 }, { x: 0.935, y: -0.041 }, { x: 0.935, y: 0.176 }, { x: 0.824, y: 0.517 }, { x: 0.546, y: 0.816 }, { x: 0.357, y: 0.915 }, { x: -0.078, y: 0.976 }, { x: -0.373, y: 0.906 }, { x: -0.71, y: 0.677 }, { x: -0.882, y: 0.394 }]
  },
  {
    id: 8, name: 'Кокос', radius: 101, score: 512,
    baseColor: '#78350f', accentColor: '#451a03', glowColor: 'rgba(120, 53, 15, 0.6)',
    vertices: [{ x: -0.98, y: -0.152 }, { x: -0.578, y: -0.779 }, { x: 0.016, y: -0.947 }, { x: 0.193, y: -0.968 }, { x: 0.435, y: -0.968 }, { x: 0.722, y: -0.664 }, { x: 0.857, y: -0.48 }, { x: 0.976, y: -0.053 }, { x: 0.935, y: 0.332 }, { x: 0.792, y: 0.582 }, { x: 0.582, y: 0.792 }, { x: 0.16, y: 0.96 }, { x: -0.398, y: 0.902 }, { x: -0.746, y: 0.615 }, { x: -0.943, y: 0.246 }]
  },
  {
    id: 9, name: 'Дыня', radius: 115, score: 1024,
    baseColor: '#eab308', accentColor: '#a16207', glowColor: 'rgba(234, 179, 8, 0.6)',
    vertices: [{ x: -0.964, y: -0.057 }, { x: -0.808, y: -0.529 }, { x: -0.496, y: -0.833 }, { x: -0.18, y: -0.96 }, { x: -0.041, y: -0.98 }, { x: 0.439, y: -0.919 }, { x: 0.771, y: -0.681 }, { x: 0.96, y: -0.053 }, { x: 0.89, y: 0.39 }, { x: 0.763, y: 0.607 }, { x: 0.513, y: 0.837 }, { x: 0.193, y: 0.964 }, { x: 0.107, y: 0.976 }, { x: -0.299, y: 0.935 }, { x: -0.664, y: 0.718 }, { x: -0.865, y: 0.439 }]
  },
  {
    id: 10, name: 'Арбуз', radius: 128, score: 2048,
    baseColor: '#16a34a', accentColor: '#14532d', glowColor: 'rgba(22, 163, 74, 0.7)',
    vertices: [{ x: -0.98, y: -0.057 }, { x: -0.808, y: -0.546 }, { x: -0.418, y: -0.874 }, { x: -0.041, y: -0.96 }, { x: 0.144, y: -0.952 }, { x: 0.509, y: -0.833 }, { x: 0.804, y: -0.566 }, { x: 0.956, y: -0.238 }, { x: 0.976, y: -0.09 }, { x: 0.931, y: 0.299 }, { x: 0.775, y: 0.587 }, { x: 0.422, y: 0.865 }, { x: 0.09, y: 0.952 }, { x: -0.422, y: 0.87 }, { x: -0.746, y: 0.632 }, { x: -0.894, y: 0.41 }]
  }
];

// Вырезанные по контуру полигональные коллайдеры для подводных предметов (раковины, галька, ёж)
export const UNDERWATER_TIERS = [
  {
    id: 0, name: 'Галька', radius: 18, score: 2,
    baseColor: '#94a3b8', accentColor: '#64748b', glowColor: 'rgba(148, 163, 184, 0.45)',
    vertices: [{ x: -0.98, y: -0.029 }, { x: -0.767, y: -0.517 }, { x: -0.472, y: -0.759 }, { x: 0.0, y: -0.894 }, { x: 0.353, y: -0.857 }, { x: 0.763, y: -0.591 }, { x: 0.923, y: -0.324 }, { x: 0.976, y: -0.111 }, { x: 0.947, y: 0.209 }, { x: 0.816, y: 0.476 }, { x: 0.595, y: 0.697 }, { x: 0.275, y: 0.849 }, { x: 0.078, y: 0.886 }, { x: -0.312, y: 0.849 }, { x: -0.595, y: 0.726 }, { x: -0.89, y: 0.414 }]
  },
  { id: 1, name: 'Белая жемчужина', radius: 25, score: 4, baseColor: '#f8fafc', accentColor: '#cbd5e1', glowColor: 'rgba(248, 250, 252, 0.55)' },
  { id: 2, name: 'Розовая жемчужина', radius: 33, score: 8, baseColor: '#f472b6', accentColor: '#db2777', glowColor: 'rgba(244, 114, 182, 0.55)' },
  { id: 3, name: 'Синяя жемчужина', radius: 42, score: 16, baseColor: '#38bdf8', accentColor: '#0284c7', glowColor: 'rgba(56, 189, 248, 0.55)' },
  {
    id: 4, name: 'Спиральная раковина', radius: 52, score: 32,
    baseColor: '#fdba74', accentColor: '#ea580c', glowColor: 'rgba(253, 186, 116, 0.5)',
    vertices: [{ x: -0.98, y: 0.021 }, { x: -0.919, y: -0.221 }, { x: -0.701, y: -0.558 }, { x: -0.336, y: -0.812 }, { x: -0.066, y: -0.882 }, { x: 0.123, y: -0.882 }, { x: 0.353, y: -0.82 }, { x: 0.824, y: -0.398 }, { x: 0.964, y: 0.004 }, { x: 0.956, y: 0.369 }, { x: 0.837, y: 0.685 }, { x: 0.611, y: 0.833 }, { x: 0.418, y: 0.874 }, { x: -0.406, y: 0.812 }, { x: -0.636, y: 0.722 }, { x: -0.915, y: 0.402 }]
  },
  {
    id: 5, name: 'Морской гребешок', radius: 63, score: 64,
    baseColor: '#fb923c', accentColor: '#c2410c', glowColor: 'rgba(251, 146, 60, 0.55)',
    vertices: [{ x: -0.98, y: -0.021 }, { x: -0.89, y: -0.316 }, { x: -0.857, y: -0.369 }, { x: -0.398, y: -0.792 }, { x: 0.0, y: -0.89 }, { x: 0.463, y: -0.8 }, { x: 0.751, y: -0.558 }, { x: 0.943, y: -0.242 }, { x: 0.976, y: -0.025 }, { x: 0.976, y: 0.082 }, { x: 0.906, y: 0.287 }, { x: 0.459, y: 0.8 }, { x: -0.004, y: 0.886 }, { x: -0.021, y: 0.886 }, { x: -0.533, y: 0.788 }, { x: -0.947, y: 0.271 }]
  },
  {
    id: 6, name: 'Бирюзовая раковина', radius: 75, score: 128,
    baseColor: '#2dd4bf', accentColor: '#0f766e', glowColor: 'rgba(45, 212, 191, 0.55)',
    vertices: [{ x: -0.98, y: -0.016 }, { x: -0.812, y: -0.439 }, { x: -0.509, y: -0.722 }, { x: -0.098, y: -0.853 }, { x: 0.365, y: -0.783 }, { x: 0.558, y: -0.673 }, { x: 0.796, y: -0.418 }, { x: 0.952, y: -0.033 }, { x: 0.976, y: 0.217 }, { x: 0.939, y: 0.513 }, { x: 0.812, y: 0.746 }, { x: 0.533, y: 0.849 }, { x: 0.369, y: 0.849 }, { x: -0.537, y: 0.779 }, { x: -0.767, y: 0.607 }, { x: -0.923, y: 0.369 }]
  },
  {
    id: 7, name: 'Розовая раковина', radius: 88, score: 256,
    baseColor: '#ec4899', accentColor: '#9d174d', glowColor: 'rgba(236, 72, 153, 0.6)',
    vertices: [{ x: -0.98, y: 0.057 }, { x: -0.882, y: -0.267 }, { x: -0.615, y: -0.607 }, { x: -0.226, y: -0.808 }, { x: 0.295, y: -0.796 }, { x: 0.886, y: -0.23 }, { x: 0.976, y: 0.033 }, { x: 0.96, y: 0.39 }, { x: 0.849, y: 0.599 }, { x: 0.775, y: 0.664 }, { x: 0.238, y: 0.804 }, { x: -0.521, y: 0.755 }, { x: -0.849, y: 0.517 }, { x: -0.902, y: 0.431 }]
  },
  {
    id: 8, name: 'Морской ёж', radius: 101, score: 512,
    baseColor: '#6366f1', accentColor: '#3730a3', glowColor: 'rgba(99, 102, 241, 0.6)',
    vertices: [{ x: -0.98, y: 0.057 }, { x: -0.878, y: -0.316 }, { x: -0.759, y: -0.509 }, { x: -0.254, y: -0.824 }, { x: -0.008, y: -0.874 }, { x: 0.041, y: -0.874 }, { x: 0.398, y: -0.8 }, { x: 0.779, y: -0.504 }, { x: 0.976, y: 0.057 }, { x: 0.935, y: 0.299 }, { x: 0.841, y: 0.5 }, { x: 0.365, y: 0.833 }, { x: 0.053, y: 0.87 }, { x: -0.012, y: 0.87 }, { x: -0.833, y: 0.525 }, { x: -0.939, y: 0.312 }]
  },
  {
    id: 9, name: 'Абалон', radius: 115, score: 1024,
    baseColor: '#06b6d4', accentColor: '#0e7490', glowColor: 'rgba(6, 182, 212, 0.65)',
    vertices: [{ x: -0.98, y: 0.127 }, { x: -0.894, y: -0.172 }, { x: -0.669, y: -0.48 }, { x: -0.23, y: -0.767 }, { x: 0.111, y: -0.837 }, { x: 0.525, y: -0.779 }, { x: 0.812, y: -0.562 }, { x: 0.976, y: -0.144 }, { x: 0.89, y: 0.246 }, { x: 0.587, y: 0.619 }, { x: 0.267, y: 0.771 }, { x: -0.189, y: 0.829 }, { x: -0.324, y: 0.829 }, { x: -0.701, y: 0.701 }, { x: -0.886, y: 0.513 }]
  },
  {
    id: 10, name: 'Сокровище жемчужин', radius: 128, score: 2048,
    baseColor: '#fbbf24', accentColor: '#d97706', glowColor: 'rgba(251, 191, 36, 0.75)',
    vertices: [{ x: -0.98, y: -0.263 }, { x: -0.771, y: -0.623 }, { x: -0.435, y: -0.87 }, { x: -0.176, y: -0.902 }, { x: 0.435, y: -0.853 }, { x: 0.771, y: -0.611 }, { x: 0.976, y: -0.283 }, { x: 0.947, y: 0.304 }, { x: 0.714, y: 0.619 }, { x: 0.406, y: 0.808 }, { x: 0.074, y: 0.89 }, { x: 0.053, y: 0.894 }, { x: -0.373, y: 0.82 }, { x: -0.697, y: 0.656 }, { x: -0.939, y: 0.381 }]
  }
];

export const LAB_TIERS = [
  { id: 0, name: 'Инертный газ', radius: 18, score: 2, baseColor: '#60a5fa', accentColor: '#2563eb', glowColor: 'rgba(96, 165, 250, 0.5)' },
  { id: 1, name: 'Водная эссенция', radius: 25, score: 4, baseColor: '#06b6d4', accentColor: '#0891b2', glowColor: 'rgba(6, 182, 212, 0.5)' },
  { id: 2, name: 'Ботанический экстракт', radius: 33, score: 8, baseColor: '#4ade80', accentColor: '#16a34a', glowColor: 'rgba(74, 222, 128, 0.5)' },
  { id: 3, name: 'Пенные пузыри', radius: 42, score: 16, baseColor: '#38bdf8', accentColor: '#0284c7', glowColor: 'rgba(56, 189, 248, 0.55)' },
  { id: 4, name: 'Магматический расплав', radius: 52, score: 32, baseColor: '#f97316', accentColor: '#c2410c', glowColor: 'rgba(249, 115, 22, 0.55)' },
  { id: 5, name: 'Квантовый вихрь', radius: 63, score: 64, baseColor: '#818cf8', accentColor: '#4f46e5', glowColor: 'rgba(129, 140, 248, 0.55)' },
  { id: 6, name: 'Плазменное облако', radius: 75, score: 128, baseColor: '#c084fc', accentColor: '#9333ea', glowColor: 'rgba(192, 132, 252, 0.6)' },
  { id: 7, name: 'Энергокристалл', radius: 88, score: 256, baseColor: '#22d3ee', accentColor: '#0891b2', glowColor: 'rgba(34, 211, 238, 0.6)' },
  { id: 8, name: 'Электрический заряд', radius: 101, score: 512, baseColor: '#facc15', accentColor: '#ca8a04', glowColor: 'rgba(250, 204, 21, 0.65)' },
  { id: 9, name: 'Термоядерный синтез', radius: 115, score: 1024, baseColor: '#f43f5e', accentColor: '#be123c', glowColor: 'rgba(244, 63, 94, 0.7)' },
  { id: 10, name: 'Философский камень', radius: 128, score: 2048, baseColor: '#e11d48', accentColor: '#9f1239', glowColor: 'rgba(225, 29, 72, 0.8)' }
];

export const GAME_CONFIG = {
  width: 440,
  height: 720,
  dangerLineY: 130,
  dangerTimeoutMs: 2500,
  dropCooldownMs: 450,
  maxSpawnTier: 4, // 0..4 доступны для сброса игроком
  gravity: 1.15,
  softAudio: true,
  tiers: [...COSMO_TIERS]
};

export const LEVELS = [
  {
    id: 'space',
    title: 'Космос',
    unlocked: true,
    theme: 'space',
    gravityY: 1.15,
    restitution: 0.12,
    friction: 0.05,
    frictionAir: 0.01,
    softAudio: true,
    assetKey: 'cardSpace',
    description: 'Мерцающие звезды, кометы и синтез космических сфер',
    tiers: COSMO_TIERS,
    guideTitle: 'ЭВОЛЮЦИЯ ПЛАНЕТ',
    boosters: [
      {
        id: 'laser',
        name: 'Лазер',
        badge: 1,
        colorClass: 'booster-laser',
        hint: '⚡ НАЖМИТЕ НА ПЛАНЕТУ ДЛЯ УНИЧТОЖЕНИЯ ⚡',
        iconType: 'laser'
      },
      {
        id: 'gravity',
        name: 'Чёрная дыра',
        badge: 1,
        colorClass: 'booster-gravity',
        iconType: 'gravity'
      },
      {
        id: 'rescue',
        name: 'Спас-импульс',
        badge: 1,
        colorClass: 'booster-rescue',
        iconType: 'rescue'
      }
    ]
  },
  {
    id: 'fruit',
    title: 'Фруктовый берег',
    unlocked: true,
    theme: 'fruit',
    gravityY: 1.18,
    restitution: 0.18,
    friction: 0.06,
    frictionAir: 0.012,
    softAudio: false,
    assetKey: 'cardFruit',
    description: 'Сочные тропические фрукты на солнечном берегу океана',
    tiers: FRUIT_TIERS,
    guideTitle: 'ЭВОЛЮЦИЯ ФРУКТОВ',
    boosters: [
      {
        id: 'blender',
        name: 'Блендер',
        badge: 1,
        colorClass: 'booster-blender',
        hint: '🍓 НАЖМИТЕ НА ФРУКТ ДЛЯ ИЗМЕЛЬЧЕНИЯ 🍓',
        iconType: 'blender'
      },
      {
        id: 'storm',
        name: 'Смерч',
        badge: 1,
        colorClass: 'booster-storm',
        iconType: 'storm'
      },
      {
        id: 'harvest',
        name: 'Урожай',
        badge: 1,
        colorClass: 'booster-harvest',
        iconType: 'harvest'
      }
    ]
  },
  {
    id: 'garage',
    title: 'Гараж',
    unlocked: true,
    theme: 'garage',
    gravityY: 1.35,
    restitution: 0.22,
    friction: 0.08,
    frictionAir: 0.01,
    softAudio: false,
    assetKey: 'cardGarage',
    description: 'Легендарные диски, сочные шины и моторная мощь',
    tiers: GARAGE_TIERS,
    guideTitle: 'ЭВОЛЮЦИЯ КОЛЁС',
    boosters: [
      {
        id: 'wrench',
        name: 'Гайковёрт',
        badge: 1,
        colorClass: 'booster-wrench',
        hint: '🔧 НАЖМИТЕ НА КОЛЕСО ДЛЯ ДЕМОНТАЖА 🔧',
        iconType: 'wrench'
      },
      {
        id: 'nitro',
        name: 'Кувалда',
        badge: 1,
        colorClass: 'booster-nitro',
        iconType: 'nitro'
      },
      {
        id: 'jack',
        name: 'Пит-стоп',
        badge: 1,
        colorClass: 'booster-jack',
        iconType: 'jack'
      }
    ]
  },
  {
    id: 'underwater',
    title: 'Подводный мир',
    unlocked: true,
    theme: 'underwater',
    gravityY: 0.85, // Океаническая плавучесть
    restitution: 0.12, // Мягкие соударения в воде
    friction: 0.04,
    frictionAir: 0.024, // Водное сопротивление
    softAudio: true,
    assetKey: 'cardUnderwater',
    description: 'Глубины океана, жемчужины, ракушки и морские сокровища',
    tiers: UNDERWATER_TIERS,
    guideTitle: 'ЭВОЛЮЦИЯ ГЛУБИН',
    boosters: [
      {
        id: 'trident',
        name: 'Трезубец',
        badge: 1,
        colorClass: 'booster-trident',
        hint: '🔱 НАЖМИТЕ НА ПРЕДМЕТ ДЛЯ УДАЛЕНИЯ 🔱',
        iconType: 'trident'
      },
      {
        id: 'vortex',
        name: 'Водоворот',
        badge: 1,
        colorClass: 'booster-vortex',
        iconType: 'vortex'
      },
      {
        id: 'tide',
        name: 'Прилив',
        badge: 1,
        colorClass: 'booster-tide',
        iconType: 'tide'
      }
    ]
  },
  {
    id: 'lab',
    title: 'Лаборатория',
    unlocked: true,
    theme: 'lab',
    gravityY: 1.25,
    restitution: 0.20,
    friction: 0.05,
    frictionAir: 0.01,
    softAudio: false,
    assetKey: 'cardLab',
    description: 'Алхимические эссенции, квантовые вихри и синтез элементов',
    tiers: LAB_TIERS,
    guideTitle: 'ЭВОЛЮЦИЯ ЭЛЕМЕНТОВ',
    boosters: [
      {
        id: 'acid',
        name: 'Кислота',
        badge: 1,
        colorClass: 'booster-acid',
        hint: '🧪 НАЖМИТЕ НА ЭЛЕМЕНТ ДЛЯ РАСТВОРЕНИЯ 🧪',
        iconType: 'acid'
      },
      {
        id: 'reactor',
        name: 'Резонанс',
        badge: 1,
        colorClass: 'booster-reactor',
        iconType: 'reactor'
      },
      {
        id: 'quantum',
        name: 'Квант',
        badge: 1,
        colorClass: 'booster-quantum',
        iconType: 'quantum'
      }
    ]
  }
];
