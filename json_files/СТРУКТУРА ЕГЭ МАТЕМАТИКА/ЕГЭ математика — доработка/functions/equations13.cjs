const wrap = math => '\\(' + math + '\\)';
const m = String.raw;
const circle = (a,b,al,bl,roots) => ({a,b,al,bl,pts:roots.map(t=>({t}))});
const tasks = [
  {
    id:'1769568452227', title:'Формулы приведения для синуса и косинуса', section:'s2',
    sourceId:'8EB2DA',
    equation:m`2\sin^2\left(\frac{3\pi}{2}+x\right)+\cos(\pi-x)=0`,
    interval:m`\left[-2\pi;-\frac{\pi}{2}\right]`,
    hints:[
      m`Примените формулы приведения к синусу и косинусу по отдельности. Синус возводится в квадрат уже после преобразования.`,
      m`Вынесите \(\cos x\). Нулевой множитель даёт самостоятельную серию корней.`,
      m`Для каждой серии подберите целые \(k\) на заданном отрезке. Проверьте правый конец отрезка.`,
    ],
    a:[
      m`\sin\left(\frac{3\pi}2+x\right)=-\cos x,\qquad \cos(\pi-x)=-\cos x.`,
      m`2\cos^2x-\cos x=0\iff\cos x(2\cos x-1)=0.`,
      m`\cos x=0\quad\text{или}\quad \cos x=\frac12.`,
    ],
    b:[
      m`x=\frac\pi2+\pi k:\quad k=-2,-1.`,
      m`x=\frac\pi3+2\pi k:\quad k=-1.`,
      m`x=-\frac\pi3+2\pi k:\quad\text{целых }k\text{ на отрезке нет}.`,
    ],
    diagram:circle(-2,-.5,'−2π','−π/2',[-5/3,-3/2,-1/2]),
    general:m`x=\frac{\pi}{2}+\pi k\quad\text{или}\quad x=\pm\frac{\pi}{3}+2\pi k,\quad k\in\mathbb Z`,
    selected:m`-\frac{5\pi}{3};\ -\frac{3\pi}{2};\ -\frac{\pi}{2}`,
  },
  {
    id:'eq13-log-double-angle', title:'Логарифм и косинус двойного угла', section:'s11',
    sourceId:'639674',
    equation:m`\log_{13}\bigl(\cos 2x-9\sqrt2\cos x-8\bigr)=0`,
    interval:m`\left[-2\pi;-\frac{\pi}{2}\right]`,
    hints:[
      m`Какому числу равен аргумент логарифма, если логарифм равен нулю? Проверьте, что при этом ОДЗ выполняется.`,
      m`Выразите \(\cos 2x\) через \(\cos x\) и решите квадратное уравнение для \(t=\cos x\).`,
      m`Отбросьте значение \(t\), выходящее за пределы \([-1;1]\), и отберите углы на заданном отрезке.`,
    ],
    a:[
      m`\log_{13}A=0\iff A=1,\quad\text{при }A=1\text{ аргумент положителен}.`,
      m`\cos 2x=2\cos^2 x-1,\qquad t=\cos x,\quad |t|\le1.`,
      m`2t^2-9\sqrt2\,t-10=(2t+\sqrt2)(t-5\sqrt2)=0.`,
      m`t=-\frac{\sqrt2}{2}\quad\text{или}\quad t=5\sqrt2>1\ \text{(не подходит)}.`,
    ],
    b:[m`x=\frac{3\pi}4+2\pi k:\quad k=-1,\qquad x=-\frac{3\pi}4+2\pi k:\quad k=0.`],
    diagram:circle(-2,-.5,'−2π','−π/2',[-5/4,-3/4]),
    general:m`x=\pm\frac{3\pi}{4}+2\pi k,\quad k\in\mathbb Z`,
    selected:m`-\frac{5\pi}{4};\ -\frac{3\pi}{4}`,
  },
  {
    id:'eq13-log-cubic', title:'Логарифмическое уравнение с кубическим многочленом', section:'s11',
    sourceId:'643677',
    equation:m`\log_3(x^3+6x^2-3x-19)=\log_3(x+5)`,
    interval:m`\left[\log_{1/2}100;\log_{1/2}0{,}3\right]`,
    hints:[
      m`Из равенства логарифмов с одинаковыми основаниями следует равенство аргументов. После приравнивания достаточно проверить \(x+5>0\).`,
      m`Сгруппируйте \(x^3-4x\) и \(6x^2-24\). Какой у них общий множитель?`,
      m`Функция \(\log_{1/2}t\) убывает. Сравните \(100\) и \(0{,}3\) со степенями \(\frac12\), чтобы отобрать корни.`,
    ],
    a:[
      m`x^3+6x^2-3x-19=x+5,\qquad x+5>0.`,
      m`x(x^2-4)+6(x^2-4)=(x+6)(x-2)(x+2)=0.`,
      m`x=-6,\ -2,\ 2.\quad x=-6\text{ исключаем по условию }x>-5.`,
    ],
    b:[
      m`100>4=(1/2)^{-2}\quad\Longrightarrow\quad\log_{1/2}100<-2.`,
      m`(1/2)^2=0{,}25<0{,}3<0{,}5=(1/2)^1\quad\Longrightarrow\quad 1<\log_{1/2}0{,}3<2.`,
      m`\text{На отрезке лежит }-2.`,
    ],
    general:m`-2;\ 2`,
    selected:m`-2`,
  },
  {
    id:'eq13-half-angle-quotient', title:'Дробь и формулы половинного угла', section:'s8',
    sourceId:'519472',
    equation:m`\frac{\sin x}{\sin^2\frac{x}{2}}=4\cos^2\frac{x}{2}`,
    interval:m`\left[-\frac{9\pi}{2};-3\pi\right]`,
    hints:[
      m`Положите \(t=x/2\) и сразу запишите ограничение из знаменателя.`,
      m`Раскройте \(\sin 2t\) и умножьте на ненулевой \(\sin t\). Вынесите \(\cos t\) без деления на него.`,
      m`Используйте \(2\sin t\cos t=\sin x\) во втором множителе. Проверьте обе серии по ОДЗ и отрезку.`,
    ],
    a:[
      m`t=\frac{x}{2},\qquad \sin t\ne0\iff x\ne 2\pi k,\ k\in\mathbb Z.`,
      m`\frac{2\sin t\cos t}{\sin^2 t}=4\cos^2 t\iff\cos t\bigl(1-2\sin t\cos t\bigr)=0.`,
      m`\cos t=0\ \text{или}\ \sin x=1.\quad \text{Обе серии удовлетворяют ОДЗ}.`,
    ],
    b:[
      m`x=\pi+2\pi k:\quad k=-2,\quad x=-3\pi.`,
      m`x=\frac\pi2+2\pi k:\quad k=-2,\quad x=-\frac{7\pi}2.`,
    ],
    diagram:circle(-4.5,-3,'−9π/2','−3π',[-3.5,-3]),
    general:m`x=\pi+2\pi k\quad\text{или}\quad x=\frac\pi2+2\pi k,\quad k\in\mathbb Z`,
    selected:m`-\frac{7\pi}{2};\ -3\pi`,
  },
  {
    id:'eq13-cubic-tangent', title:'Кубическое уравнение по тангенсу', section:'s7',
    sourceId:'513919',
    equation:m`\tan^3x+\tan^2x-3\tan x-3=0`,
    interval:m`\left[2\pi;\frac{7\pi}{2}\right]`,
    hints:[
      m`Введите \(t=\tan x\). Какие \(x\) не входят в область определения тангенса?`,
      m`Вынесите \(t^2\) из первых двух слагаемых и \(-3\) из двух последних.`,
      m`Для трёх значений тангенса выпишите три серии с периодом \(\pi\). Для каждой решите двойное неравенство на \(k\).`,
    ],
    a:[
      m`x\ne\frac\pi2+\pi k,\quad t=\tan x.`,
      m`t^2(t+1)-3(t+1)=(t+1)(t^2-3)=0.`,
      m`\tan x=-1\quad\text{или}\quad\tan x=\pm\sqrt3.`,
    ],
    b:[
      m`x=-\frac\pi4+\pi k:\quad k=3.`,
      m`x=\frac\pi3+\pi k:\quad k=2,3.`,
      m`x=-\frac\pi3+\pi k:\quad k=3.`,
    ],
    diagram:circle(2,3.5,'2π','7π/2',[7/3,8/3,11/4,10/3]),
    general:m`x=-\frac\pi4+\pi k\quad\text{или}\quad x=\pm\frac\pi3+\pi k,\quad k\in\mathbb Z`,
    selected:m`\frac{7\pi}{3};\ \frac{8\pi}{3};\ \frac{11\pi}{4};\ \frac{10\pi}{3}`,
  },
  {
    id:'eq13-common-factor', title:'Группировка по общему множителю', section:'s7',
    sourceId:'16.12.2025/951/13',
    equation:m`(2\sin x-\cos x)(1+\cos x)=\sin^2x`,
    interval:m`\left[\frac{17\pi}{2};\frac{19\pi}{2}\right]`,
    hints:[
      m`Выразите \(\sin^2x\) через \(\cos x\) и разложите полученную разность квадратов.`,
      m`Перенесите всё влево и вынесите \(1+\cos x\). При делении на него потерялась бы одна серия.`,
      m`Отберите корни из обеих ветвей на отрезке. У уравнения \(\sin x=\frac12\) две серии.`,
    ],
    a:[
      m`\sin^2x=1-\cos^2x=(1-\cos x)(1+\cos x).`,
      m`(1+\cos x)\bigl(2\sin x-\cos x-(1-\cos x)\bigr)=0.`,
      m`(1+\cos x)(2\sin x-1)=0\iff\cos x=-1\quad\text{или}\quad\sin x=\frac12.`,
    ],
    b:[
      m`x=\pi+2\pi k:\quad k=4,\quad x=9\pi.`,
      m`x=\frac{\pi}6+2\pi k:\quad\text{целых }k\text{ на отрезке нет}.`,
      m`x=\frac{5\pi}6+2\pi k:\quad k=4,\quad x=\frac{53\pi}6.`,
    ],
    diagram:circle(8.5,9.5,'17π/2','19π/2',[53/6,9]),
    general:m`x=\pi+2\pi k,\quad x=\frac\pi6+2\pi k,\quad x=\frac{5\pi}6+2\pi k,\quad k\in\mathbb Z`,
    selected:m`\frac{53\pi}{6};\ 9\pi`,
  },
  {
    id:'eq13-long-interval', title:'Отбор корней на отрезке длиннее полного оборота', section:'s3',
    sourceId:'07.04.2026/959/13',
    equation:m`\sin x+\sqrt3\cos\left(\frac{3\pi}{2}-\frac x2\right)=0`,
    interval:m`[8\pi;11\pi]`,
    hints:[
      m`Выразите оба слагаемых через \(t=x/2\). Для косинуса сдвинутого угла проверьте знак по формуле косинуса разности.`,
      m`Вынесите \(\sin t\) и решите оба простейших уравнения. У серий по \(x\) будут разные периоды.`,
      m`Удобно отбирать \(t\) на отрезке \([4\pi;11\pi/2]\), затем удвоить каждый найденный угол.`,
    ],
    a:[
      m`t=\frac x2,\quad \sin x=2\sin t\cos t,\quad\cos\left(\frac{3\pi}2-t\right)=-\sin t.`,
      m`\sin t(2\cos t-\sqrt3)=0\iff\sin t=0\quad\text{или}\quad\cos t=\frac{\sqrt3}{2}.`,
      m`t=\pi k\quad\text{или}\quad t=\pm\frac{\pi}{6}+2\pi k.`,
    ],
    b:[
      m`x\in[8\pi;11\pi]\iff t\in\left[4\pi;\frac{11\pi}{2}\right].`,
      m`t=\pi k:\quad k=4,5.`,
      m`t=\frac\pi6+2\pi k:\quad k=2;\qquad t=-\frac\pi6+2\pi k:\quad\text{целых }k\text{ нет}.`,
      m`\text{Удваиваем }4\pi,\ \frac{25\pi}{6},\ 5\pi.`,
    ],
    diagram:{...circle(4,5.5,'4π','11π/2',[4,25/6,5]),variable:'t'},
    sceneLabel:m`Отбор на окружности для \(t=x/2\)`,
    general:m`x=2\pi k\quad\text{или}\quad x=\pm\frac\pi3+4\pi k,\quad k\in\mathbb Z`,
    selected:m`8\pi;\ \frac{25\pi}{3};\ 10\pi`,
  },
];

module.exports=tasks.map(task=>{
  const {id,title,section,sourceId,equation,interval,a,b,diagram,sceneLabel,hints,general,selected}=task;
  const text='а) Решите уравнение '+wrap(equation)+'.\nб) Отберите корни на отрезке '+wrap(interval)+'.';
  const answer='а) '+wrap(general)+'.\nб) '+wrap(selected)+'.';
  const paper={a:[...a,general+'.'],b, ...(diagram?{circle:diagram}:{}), hints, sceneLabel};
  return {id,title,section,sourceId,text,answer,ap:answer,paper,steps:[],difficulty:'medium'};
});
