// An application that only uses the custom element. No chat imports or CSS.
import 'sayfig/element';

export function exercise(){
  const board=document.createElement('gen-board');
  document.body.append(board);
  const stream=board.begin();
  stream.write('{"blocks":[{"type":"reading","subject":"rates","lens":"rate","rank":"lowest","items":[');
  stream.write('{"text":"甲：10 人报名，8 人到场。"},');
  stream.flush();
  const root=board.shadowRoot!;
  if(root.querySelectorAll('[data-record]').length!==1||root.querySelector('figcaption strong'))
    throw new Error('Invalid preview from sayfig/element');
  stream.write('{"text":"乙：20 人报名，10 人到场。"}]}]}');
  stream.finish();
  const result=root.querySelector('figcaption strong')?.textContent;
  if(!result?.includes('乙的到场率最低，50%'))throw new Error('Invalid result from sayfig/element');
  board.reset();
  board.remove();
  return result;
}
