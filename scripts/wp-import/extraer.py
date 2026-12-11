"""Extrae de la exportación WXR de WordPress lo necesario para la migración.
Uso: python3 -I extraer.py export.xml salida.json"""
import sys, json, collections
import xml.etree.ElementTree as ET
ns={'wp':'http://wordpress.org/export/1.2/','content':'http://purl.org/rss/1.0/modules/content/','excerpt':'http://wordpress.org/export/1.2/excerpt/'}
ch=ET.parse(sys.argv[1]).getroot().find('channel')
def g(i,k):
    e=i.find(k,ns); return e.text if e is not None else None
def meta(p): return {m.find('wp:meta_key',ns).text: m.find('wp:meta_value',ns).text for m in p.findall('wp:postmeta',ns)}
terms=[]
for t in ch.findall('wp:term',ns):
    tm={m.find('wp:meta_key',ns).text: m.find('wp:meta_value',ns).text for m in t.findall('wp:termmeta',ns)}
    terms.append(dict(id=g(t,'wp:term_id'),tax=g(t,'wp:term_taxonomy'),slug=g(t,'wp:term_slug'),parent=g(t,'wp:term_parent'),name=g(t,'wp:term_name'),desc=g(t,'wp:term_description'),
        rm_title=tm.get('rank_math_title'),rm_desc=tm.get('rank_math_description'),order=tm.get('order'),thumb=tm.get('thumbnail_id'),image=tm.get('image')))
cats=[dict(slug=g(c,'wp:category_nicename'),name=g(c,'wp:cat_name'),parent=g(c,'wp:category_parent')) for c in ch.findall('wp:category',ns)]
att={}; prods=[]; pages=[]; other=collections.Counter()
for i in ch.findall('item'):
    pt=g(i,'wp:post_type'); m=meta(i)
    if pt=='attachment':
        att[g(i,'wp:post_id')]=dict(url=g(i,'wp:attachment_url'),alt=m.get('_wp_attachment_image_alt'),title=g(i,'title'))
    elif pt in('product','page'):
        d=dict(id=g(i,'wp:post_id'),title=g(i,'title'),slug=g(i,'wp:post_name'),status=g(i,'wp:status'),menu_order=int(g(i,'wp:menu_order') or 0),
            date=g(i,'wp:post_date_gmt'),parent=g(i,'wp:post_parent'),content=g(i,'content:encoded'),excerpt=g(i,'excerpt:encoded'),link=g(i,'link'),
            terms=[(c.get('domain'),c.get('nicename')) for c in i.findall('category')],
            meta={k:v for k,v in m.items() if k in('_sku','_regular_price','_sale_price','_price','_stock_status','_thumbnail_id','_product_image_gallery','_alg_wc_cpp_currency','_product_currency','rank_math_title','rank_math_description','rank_math_robots','rank_math_canonical_url','rank_math_focus_keyword','_wp_page_template')})
        (prods if pt=='product' else pages).append(d)
json.dump(dict(terms=terms,cats=cats,att=att,prods=prods,pages=pages),open(sys.argv[2],'w'),ensure_ascii=False)
print(len(prods),'productos',len(pages),'páginas',len(att),'adjuntos')
