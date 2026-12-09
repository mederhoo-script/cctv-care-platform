export const site={name:"CCTV Care",promise:"Making security smarter, more accessible and more reliable.",phone:"08052866049",whatsapp:"2348052866049"};
export const nav=[["Home","/"],["Products","/products"],["Installation","/installation"],["Security audits","/security-audits"],["Support","/support"],["About","/about"],["Contact","/contact"]] as const;
export const whatsapp=(text="Hello CCTV Care, I would like to make an enquiry.", number=site.whatsapp)=>"https://wa.me/"+number.replace(/\\D/g,"")+"?text="+encodeURIComponent(text);
