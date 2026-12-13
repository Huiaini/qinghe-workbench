import b_lushan_1 from './images/b_lushan_1.webp';
import b_restaurant from './images/b_restaurant.webp';
import b_game_word from './images/b_game_word.webp';
import b_game_yuwen from './images/b_game_yuwen.webp';
/* 模板馆里几个示例自带的画面。没写 ai: 0 的是用图像模型生成的示意图；写了 ai: 0 的不是（截图、封面）。课件里用到哪一张，导出时才带上哪一张 */
var CW_MEDIA = {
  'b:lushan-1': { name: '《望庐山瀑布》示例画面', data: b_lushan_1 },
  'b:restaurant': { name: '餐厅点餐 示例场景图', data: b_restaurant },
  'b:game-word': { name: '单词大作战 封面', ai: 0, data: b_game_word },
  'b:game-yuwen': { name: '语文大作战 封面', ai: 0, data: b_game_yuwen },
};

export { CW_MEDIA };
