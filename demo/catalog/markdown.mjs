import { sections, notes } from './data.mjs';

// Keep the GitHub list readable without JavaScript or a separate web host.
export function catalogMarkdown(version) {
  const links = sections.map(s=>'['+s.name+' '+s.rows.length+'](#'+s.name+')');
  const lines = [
    '<!-- Generated from demo/catalog/data.mjs by npm run demo. -->',
    '# Sayfig 说画 · 功能清单','',
    'v'+version+' · [在线体验](https://9963kk.github.io/sayfig/) · [交互清单](https://9963kk.github.io/sayfig/features/) · [项目首页](../README.md) · [API 手册](API.zh-CN.md) · [下载交互版与源码](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip)','',
    '在[对话](https://9963kk.github.io/sayfig/)中点「功能清单」，可以用当前图表试读、改数和追问。也可以解压源码，离线打开 `demo/features.html`，搜索用途和接口、预览内置组件或复制画布 JSON。','',
    links.slice(0,4).join(' · '),'',links.slice(4,8).join(' · '),'',links.slice(8).join(' · ')+' · [使用范围](#使用范围)',''
  ];
  for(const section of sections) {
    lines.push('## '+section.name,'',section.note,'');
    for(const row of section.rows) {
      const name=row.source ? '['+row.name+'](../'+row.source+')' : row.name;
      const trial=section.id==='conversation'?'　[在清单里试用](https://9963kk.github.io/sayfig/features/#'+row.id+')':'';
      const key=row.kind==='art' ? row.key : '`'+row.key+'`';
      lines.push('- **'+name+'**　'+key+'　'+row.summary+trial+'<br>',
        '  '+row.detail.replaceAll('<gen-board>','`<gen-board>`')+(row.fields?'<br>':''));
      if(row.fields) lines.push('  '+row.fields.join('。')+'。');
      lines.push('');
    }
  }
  lines.push('## 使用范围','',...notes.map(note=>'- '+note),'');
  return lines.join('\n');
}
