"""Generate the four stock fallback controls only. RHMI assets are declarative, no new privileges.
Existing state/component IDs remain unchanged (including the ID8 sentinel).
"""
import json
from xml.etree import ElementTree as ET
BUTTONS=[('EQ_PAGE','Page','Страница'),('EQ_BAND','Band','Полоса'),('EQ_MINUS','−1','−1'),('EQ_PLUS','+1','+1')]
def build_native(root):
 def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
 def cell(v,t):return {'value':v,'type':t}
 for family in ['ID7','ID8']:
  base=root/'uiDescriptions'/family; doc=json.loads((base/'uiDescription.json').read_text())
  xml=ET.parse(base/'application.xml'); main=xml.find("./container[@id='1']"); components=doc['containers']['1']['components']
  group=(main.find("layoutGroup[@name='List']") if family=='ID8' else ET.SubElement(main,'layoutGroup',{'id':'180','name':'Bar'}))
  first_component=next((i for i,element in enumerate(group) if element.tag=='component'),len(group))
  for i,(name,english,russian) in enumerate(BUTTONS,181):
   assert str(i) not in components
   c=ET.Element('component',id=str(i),type='button',widget='LT_Button_MediaEntry_1Row' if family=='ID8' else 'LT_Button_1Row_Laptimer')
   # Native ID8 rows precede the graphic: buttons remain available even if this firmware cannot display its bitmap.
   if family=='ID8': group.insert(first_component+i-181,c)
   else:group.append(c)
   props={'Visible':cell(1,'UInt'),'Focusable':cell(3,'UInt')}
   ET.SubElement(c,'property',id='2',value='1');ET.SubElement(c,'property',id='3',value='3')
   sid=cell('SID_EQ_NATIVE_'+name,'StringId')
   if family=='ID7':row={'Text':sid}
   else:row={'PrimaryText':sid,'FrequencyText':cell('','Text'),'FrequencyVisible':cell(False,'Bool'),'IconVisible':cell(False,'Bool'),'ProgressVisible':cell(False,'Bool'),'IsPlaying':cell(False,'Bool')}
   components[str(i)]={'type':'button','name':name,'properties':props,'rows':[row]}
  write(base/'uiDescription.json',doc);ET.indent(xml,space='    ');xml.write(base/'application.xml',encoding='utf-8',xml_declaration=True)
 for f in (root/'variantGroups/Common/texts').glob('*.json'):
  data=json.loads(f.read_text());data.update({'SID_EQ_NATIVE_'+n:r if f.stem.startswith('ru') else e for n,e,r in BUTTONS});write(f,data)
