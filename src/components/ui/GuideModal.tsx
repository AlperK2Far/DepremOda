import React, { useState } from 'react';
import {
  AlertOctagon,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useSimulationStore } from '../../store/useSimulationStore';

type GuideTab = 'before' | 'during' | 'after' | 'nonstructural';

export const GuideModal: React.FC = () => {
  const showGuideModal = useSimulationStore((s) => s.showGuideModal);
  const setGuideModalOpen = useSimulationStore((s) => s.setGuideModalOpen);
  const [activeTab, setActiveTab] = useState<GuideTab>('during');

  if (!showGuideModal) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[88vh] bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                AFAD Deprem Bilinci ve Güvenli Yaşam Rehberi
              </h2>
              <p className="text-[11px] text-slate-400">
                Topluma Hizmet Uygulamaları · Yapısal Olmayan Tehlikeleri Azaltma
              </p>
            </div>
          </div>
          <button
            onClick={() => setGuideModalOpen(false)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-2 bg-slate-900/90 border-b border-slate-800 flex flex-wrap gap-1.5">
          {[
            { id: 'before' as const, label: 'Deprem Öncesi', icon: Wrench },
            { id: 'during' as const, label: 'Deprem Sırası (Çök-Kapan-Tutun)', icon: ShieldCheck },
            { id: 'after' as const, label: 'Deprem Sonrası', icon: ClipboardList },
            { id: 'nonstructural' as const, label: 'Eşya Sabitleme İlkeleri', icon: ShieldAlert },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  active
                    ? 'bg-sky-500 text-white shadow-md shadow-sky-500/25'
                    : 'bg-slate-800/80 text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs text-slate-200 leading-relaxed">
          {activeTab === 'during' && (
            <>
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/35">
                <h3 className="text-sm font-extrabold text-emerald-300 mb-3">
                  Deprem Anında Tek Doğru Davranış: ÇÖK – KAPAN – TUTUN
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-emerald-500/25 space-y-1">
                    <div className="text-emerald-400 font-black text-sm">1. ÇÖK</div>
                    <p className="text-slate-300">
                      Güvenli bir yer (sağlam masa altı veya dolgun baza/kanepe yanı) bularak diz
                      üstü çökün. Panikle ayakta koşmayın.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-emerald-500/25 space-y-1">
                    <div className="text-emerald-400 font-black text-sm">2. KAPAN</div>
                    <p className="text-slate-300">
                      Başınızı ve ensenizi iki elinizle veya varsa bir yastıkla kapatarak düşen
                      cisimlerden koruyun.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-emerald-500/25 space-y-1">
                    <div className="text-emerald-400 font-black text-sm">3. TUTUN</div>
                    <p className="text-slate-300">
                      Sarsıntı tamamen durana kadar sağlam mobilyanın ayağına veya kenarına sıkıca
                      tutunun ve onunla birlikte hareket edin.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/35 space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-300 flex items-center gap-1.5">
                  <AlertOctagon className="w-4 h-4" />
                  <span>Deprem Sırasında Kesinlikle Yapılmaması Gerekenler</span>
                </h4>
                <ul className="space-y-1.5 text-slate-200">
                  <li>
                    • <strong>Merdivenlere ve çıkışa koşmayın:</strong> Merdivenler binanın en zayıf
                    noktalarındandır ve sarsıntıda ilk hasar görebilen alanlardır.
                  </li>
                  <li>
                    • <strong>Balkonlara çıkmayın ve pencereden atlamayın:</strong> Balkonlar
                    taşıyıcı konsollardır; cam kırıkları ve düşme riski hayati tehlike taşır.
                  </li>
                  <li>
                    • <strong>Asansör kullanmayın:</strong> Elektrik kesintisi veya kuyu hasarı
                    nedeniyle mahsur kalabilirsiniz.
                  </li>
                  <li>
                    • <strong>Pencere, ayna, camlı vitrin ve ağır avize altında beklemeyin.</strong>
                  </li>
                </ul>
              </div>
            </>
          )}

          {activeTab === 'before' && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-sky-300">
                Deprem Öncesi Yaşam Alanı Hazırlığı
              </h3>
              {[
                {
                  title: 'Yüksek ve Ağır Eşyaları Sabitleyin',
                  body: 'Gardırop, kitaplık, vitrin, şifonyer ve televizyonları mutlaka L-demiri, çelik halat veya uygun duvar dübeliyle taşıyıcı duvarlara sabitleyin.',
                },
                {
                  title: 'Yatak ve Oturma Gruplarını Doğru Konumlandırın',
                  body: 'Yatağınızı pencere önünden uzağa yerleştirin; yatak başucuna ve kanepe üstüne ağır tablo, ayna veya raf asmayın.',
                },
                {
                  title: 'Tahliye Koridorunu Boş Tutun',
                  body: 'Oda kapılarının hemen arkasına veya çıkış koridoruna devrilebilecek yüksek dolap, portmanto veya bisiklet koymayın.',
                },
                {
                  title: 'Afet ve Acil Durum Çantası Hazırlayın',
                  body: 'Su, uzun ömürlü gıda, el feneri, yedek pil, düdük, ilk yardım seti, önemli belge fotokopileri ve düzenli ilaçlarınızı kolay ulaşılır bir noktada bulundurun.',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 flex items-start gap-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-white">{item.title}</div>
                    <p className="text-slate-300 mt-0.5">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'after' && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-sky-300">
                Deprem Sonrası İlk Dakikalar ve Güvenli Tahliye
              </h3>
              {[
                {
                  title: 'Sarsıntı Tamamen Durana Kadar Bekleyin',
                  body: 'Önce kendi güvenliğinizden emin olun, çevrenizde yaralı veya sıkışmış kişi olup olmadığını kontrol edin.',
                },
                {
                  title: 'Tesisat Vanalarını Kapatın & Kibrit/Çakmak Yakmayın',
                  body: 'Gaz kokusu ihtimaline karşı kesinlikle kibrit, çakmak veya elektrik düğmesi kullanmayın. Mümkünse doğalgaz, su ve elektrik ana şalterlerini kapatın.',
                },
                {
                  title: 'Aydınlatma için El Feneri Kullanın, Sakin Tahliye Olun',
                  body: 'Kırık camlara karşı ayakkabılarınızı giyin, afet çantanızı alıp merdivenlerden sakin şekilde inerek e-Devlet üzerinden belirlenmiş Toplanma Alanınıza gidin.',
                },
                {
                  title: 'Artçı Sarsıntılara Hazır Olun & Hatları Meşgul Etmeyin',
                  body: 'Telefon görüşmesi yerine SMS veya internet tabanlı mesajlaşmayı tercih edin; acil durumlar için 112 hattını açık bırakın.',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 flex items-start gap-3"
                >
                  <span className="w-5 h-5 rounded-full bg-sky-500/20 text-sky-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div>
                    <div className="font-bold text-white">{item.title}</div>
                    <p className="text-slate-300 mt-0.5">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'nonstructural' && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-amber-300">
                Yapısal Olmayan Tehlikeler Neden Önemlidir?
              </h3>
              <p className="text-slate-300">
                Araştırmalar, depremlerdeki yaralanmaların yaklaşık <strong>%50’sinin</strong> ve
                maddi kayıpların büyük bölümünün bina yıkılmasa bile{' '}
                <strong>devrilen mobilyalar, düşen eşyalar ve kırılan camlar</strong> gibi yapısal
                olmayan tehlikelerden kaynaklandığını göstermektedir.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700">
                  <div className="font-bold text-amber-300 mb-1">L-Demiri (Köşebent) Nedir?</div>
                  <p className="text-slate-300">
                    Mobilyanın üst arka yüzeyini duvarın sağlam kısmına vidalamaya yarayan ekonomik
                    çelik bağlantı aparatıdır. Gardırop, kitaplık ve vitrinlerin devrilmesini %95+
                    oranında önler.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700">
                  <div className="font-bold text-emerald-300 mb-1">Güvenli Bölge Nasıl Seçilir?</div>
                  <p className="text-slate-300">
                    Pencere camından, sarkıt avizeden ve sabitlenmemiş dolaplardan uzak; sağlam bir
                    masa altı veya dolgun baza/kanepe yanı en güvenli yaşam alanını sunar.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Kaynak: AFAD (Afet ve Acil Durum Yönetimi Başkanlığı) Afet Farkındalık İlkeleri
          </span>
          <button
            onClick={() => setGuideModalOpen(false)}
            className="px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition-colors"
          >
            Anladım, Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
