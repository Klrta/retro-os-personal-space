import type { ThemeConfig } from '@/core/types'

/**
 * 桌面主题与看板娘静态配置
 * - wallpaperUrl：可选自定义像素壁纸路径（如 '/assets/wallpaper.png'），留空或加载失败时使用 PC-98 网点背景
 * - mascotUrl：可选像素看板娘立绘路径（如 '/assets/mascot.png'），留空或加载失败时显示复古虚线占位框
 */
export const THEME_CONFIG: ThemeConfig = {
  wallpaperUrl: '',
  mascotUrl: '/assets/mascot.jpg',
  mascotName: 'PC-98 赛博看板娘',
  mascotLines: [
    '欢迎连接至 RETRO_OS // 98！试试打开左侧桌面程序吧~',
    '右下角可以随时开关 CRT 扫描线和 8-bit 音效哦。',
    '所有窗口都可以按住标题栏拖拽叠放，放心，拖不出屏幕顶部！',
    '正在以 56K 调制解调器全速加载灵感……滴滴嘟嘟——',
    '听说在「关于我.txt」的“帮助”菜单里藏着一个神秘彩蛋？',
    '手持水晶与圣剑，誓死守护这片 640K 的像素星空！',
  ],
}
