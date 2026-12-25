//~ Numéros d’urgence publics ; jamais de numéro personnel. Données du voyage.
const URG_GROUPES=[{id:"mer",titre:"En mer"},{id:"sante",titre:"Santé"},{id:"terre",titre:"À terre"}];
const URG=[
 {id:"europe",groupe:"mer",nom:"Urgence (Europe)",tel:"112",sur:true},
 {id:"gardecotes",groupe:"mer",nom:"Garde-côtes",tel:"108",sur:true},
 {id:"port-lefkada",groupe:"mer",nom:"Police portuaire de Lefkada",tel:"+30 26450 22322",sur:true},
 {id:"port-nydri",groupe:"mer",nom:"Police portuaire de Nydri",tel:"+30 26450 92509",sur:true},
 {id:"port-vathy",groupe:"mer",nom:"Police portuaire de Vathy (Ithaque)",tel:"+30 26740 32909",sur:true},
 {id:"port-fiskardo",groupe:"mer",nom:"Police portuaire de Fiskardo",tel:"+30 26740 41400",sur:false},
 {id:"ambulance",groupe:"sante",nom:"Ambulance",tel:"166",sur:true},
 {id:"hopital-lefkada",groupe:"sante",nom:"Hôpital de Lefkada",tel:"+30 26450 38200",sur:true},
 {id:"sante-meganisi",groupe:"sante",nom:"Centre de santé de Meganisi",tel:"+30 26450 51304",sur:false},
 {id:"sante-vathy",groupe:"sante",nom:"Centre de santé de Vathy (Ithaque)",tel:"+30 26740 32222",sur:false},
 {id:"police",groupe:"terre",nom:"Police",tel:"100",sur:true},
 {id:"pompiers",groupe:"terre",nom:"Pompiers",tel:"199",sur:true},
 {id:"taxi-lefkada",groupe:"terre",nom:"Taxi à Lefkada",tel:"+30 26450 21200",sur:false,feuille:false},
 {id:"taxi-ithaque",groupe:"terre",nom:"Taxi à Ithaque",tel:"+30 26740 33030",sur:false,feuille:false}];
