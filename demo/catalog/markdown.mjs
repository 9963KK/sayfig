import { alternatives } from './structures.mjs';
import { sections, notes } from './data.mjs';

// Keep the GitHub list readable without JavaScript or a separate web host.
export function catalogMarkdown(version) {
  const links = sections.map(s=>'['+s.name+' '+s.rows.length+'](#'+s.name.replaceAll('、','')+')');
  const lines = [
    '<!-- Generated from demo/catalog/data.mjs by npm run demo. -->',
    '# Sayfig 说画 · 功能清单','',
    'v'+version+' · [在线体验](https://9963kk.github.io/sayfig/) · [交互清单](https://9963kk.github.io/sayfig/features/) · [项目首页](../README.md) · [API 手册](API.zh-CN.md) · [下载交互版与源码](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip)','',
    '在[对话](https://9963kk.github.io/sayfig/)中点「功能清单」，可以比较数据、追踪关系，或把一段话换两种画法。试试[对照新旧版清单](https://9963kk.github.io/sayfig/features/#read-lists/difference-arches-forms)、[核对缺项和待确认项](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms)，也可以[比较原文与图形](https://9963kk.github.io/sayfig/features/#evaluation/options)，分别记录判断和审美偏好。下载并解压源码后，离线打开 `demo/features.html` 可以预览组件和复制画布 JSON。','',
    '[十类原文的读图指南](READING.zh-CN.md) · [探索总览与实验记录](EXPERIMENTS.zh-CN.md)','',
    links.slice(0,4).join(' · '),'',links.slice(4,8).join(' · '),'',links.slice(8).join(' · ')+' · [使用范围](#使用范围)',''
  ];
  for(const section of sections) {
    lines.push('## '+section.name,'',section.note,'');
    for(const row of section.rows) {
      const name=row.source ? '['+row.name+'](../'+row.source+')' : row.name;
      const trial=['conversation','connections','readings','evaluation'].includes(section.id)?'　[在清单里试用](https://9963kk.github.io/sayfig/features/#'+row.id+')':'';
      const other=section.id==='connections'&&alternatives[row.id.slice(4)];
      const alternate=other?' · ['+other.title+'](https://9963kk.github.io/sayfig/features/#'+row.id+'/'+other.id+')':'';
      const key=row.kind==='art' ? row.key : '`'+row.key+'`';
      lines.push('- **'+name+'**　'+key+'　'+row.summary+trial+alternate+'<br>',
        '  '+row.detail.replaceAll('<gen-board>','`<gen-board>`')+(row.fields?'<br>':''));
      if(row.fields) lines.push('  '+row.fields.join('。')+'。');
      lines.push('');
    }
  }
  lines.push('## 使用范围','',...notes.map(note=>'- '+note),'');
  return lines.join('\n');
}
