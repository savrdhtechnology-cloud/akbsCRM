export const poultryKccReference = 'https://www.dahd.gov.in/sites/default/files/2023-08/AHDF-KCCGuidelines.pdf';
export const cgtmseAssessmentReference = 'https://www.cgtmse.in/Default/ViewFile/?id=1743176302611_CGTMSE+-+Scheme+Document+CGS+I_updated+as+on+Apr+1+2025.pdf&path=Page';

export const kccStages = ['Eligibility verification','Documents pending','Application ready','Submitted','Bank appraisal','Sanctioned','Disbursed','Rejected'] as const;
export const kccDocuments = ['Applicant KYC','Shed ownership / lease evidence','Working capital assessment','Farm cash flow','Integrator agreement if applicable','Bank application','Sanction letter if issued'] as const;
export const kccMilestones = ['Application submission','Bank decision','First drawdown','Annual review'] as const;
export type PoultryAssistance = {
 applicant:'unknown'|'individual'|'joint'|'jlg'|'shg'|'other';
 shed:'unknown'|'owned'|'rented'|'leased'|'other';
 district:string; bank:string; reference:string;
 requested:number; districtScale:number; bankAcceptedBase:number; sanctioned:number; drawn:number;
 application:string; stage:typeof kccStages[number]; evidence:string; notes:string;
 checked:string[]; datePlan:Partial<Record<typeof kccMilestones[number],{estimated:string;confirmed:string}>>;
 history:{stage:typeof kccStages[number];date:string;reference:string}[];
};

export const newPoultryAssistance=():PoultryAssistance=>({
 applicant:'unknown',shed:'unknown',district:'',bank:'',reference:'',requested:0,districtScale:0,
 bankAcceptedBase:0,sanctioned:0,drawn:0,application:'',stage:'Eligibility verification',evidence:'',notes:'',
 checked:[],datePlan:{},history:[],
});

export function assessPoultryAssistance(settings:PoultryAssistance, working:number, bankFinance:number) {
 const {applicant,shed}=settings;
 const applicantFits=['individual','joint','jlg','shg'].includes(applicant);
 const hasShed=['owned','rented','leased'].includes(shed);
 const bankAssessed=Math.min(working,settings.districtScale||Infinity,settings.bankAcceptedBase||Infinity);
 const requested=Math.min(settings.requested,bankAssessed,bankFinance);
 const verified=Boolean(settings.reference.trim()&&settings.evidence.trim());
 const sanctioned=verified&&['Sanctioned','Disbursed'].includes(settings.stage)?settings.sanctioned:0;
 const drawn=sanctioned>0&&settings.stage==='Disbursed'?Math.min(sanctioned,settings.drawn):0;
 const status=settings.stage==='Rejected'?'Rejected':drawn>0?'Disbursed':sanctioned>0?'Sanctioned':
  applicantFits&&hasShed?'Potentially eligible':'Verification required';
 const reason=applicantFits&&hasShed?'Applicant and shed information fit the listed categories. The lender must verify documents, district scale of finance and proposed use.':
  'Confirm the poultry applicant type and documented access to an owned, rented or leased shed with the lender.';
 return {status,reason,bankAssessed,requested,sanctioned,drawn,illustrativeTerm:Math.max(0,bankFinance-requested)};
}

export function validatePoultryAssistance(data:PoultryAssistance) {
 if([data.requested,data.districtScale,data.bankAcceptedBase,data.sanctioned,data.drawn].some(value=>!Number.isFinite(value)||value<0)||
  data.drawn>data.sanctioned)throw Error('Enter valid poultry working capital amounts. Drawdown cannot exceed the sanction.');
}
