import type { LocalizedString } from './types';

// The initial catalogue is keyed by stable course slugs. Admin edits, including
// an intentionally empty list, take precedence over these draft suggestions.
const defaults: Record<string, [string, string][]> = {
  'tech-explorers-4-5': [
    ['Tiny Bot', 'Tiny Bot'],
    ['STEAM Park', 'STEAM Park'],
    ['Thymio', 'Thymio'],
    ['Gears and wheels', 'Engrenages et roues'],
    ['Sensors', 'Capteurs'],
    ['Command sequences', 'Séquences de commandes'],
  ],
  'robotique-6-9': [
    ['LEGO Education SPIKE Essential', 'LEGO Education SPIKE Essential'],
    ['WeDo 2.0', 'WeDo 2.0'],
    ['Motors', 'Moteurs'],
    ['Motion, tilt and colour sensors', 'Capteurs de mouvement, d’inclinaison et de couleur'],
    ['Gears and mechanisms', 'Engrenages et mécanismes'],
    ['Icon-based programming', 'Programmation par icônes'],
  ],
  'programmation-6-9': [
    ['Icon-based coding', 'Codage par icônes'],
    ['Sequences', 'Séquences'],
    ['Loops', 'Boucles'],
    ['Conditions', 'Conditions'],
    ['Events', 'Événements'],
    ['Debugging', 'Débogage'],
    ['Animation', 'Animation'],
  ],
  'entrepreneuriat-6-9': [
    ['Design thinking', 'Pensée design'],
    ['Problem solving', 'Résolution de problèmes'],
    ['Prototyping', 'Prototypage'],
    ['Simple pricing', 'Fixation des prix'],
    ['Pitching', 'Présentation d’un projet'],
    ['Teamwork', 'Travail en équipe'],
  ],
  'robotique-10-13': [
    ['Arduino', 'Arduino'],
    ['Motors and servos', 'Moteurs et servomoteurs'],
    ['Ultrasonic and line sensors', 'Capteurs à ultrasons et de suivi de ligne'],
    ['PID control', 'Régulation PID'],
    ['C++', 'C++'],
  ],
  'programmation-10-13': [
    ['Python', 'Python'],
    ['C++', 'C++'],
    ['Algorithms', 'Algorithmes'],
    ['Variables and functions', 'Variables et fonctions'],
    ['Debugging', 'Débogage'],
  ],
  'electronique-10-13': [
    ['Arduino', 'Arduino'],
    ['STM32', 'STM32'],
    ['Breadboard', 'Plaque d’essai'],
    ['Multimeter', 'Multimètre'],
    ["Ohm's law", 'Loi d’Ohm'],
    ['Circuit diagrams', 'Schémas de circuits'],
  ],
  'impression-design-3d-10-13': [
    ['Tinkercad', 'Tinkercad'],
    ['Fusion 360', 'Fusion 360'],
    ['3D printing', 'Impression 3D'],
    ['Slicing', 'Découpage en couches'],
    ['Technical drawing', 'Dessin technique'],
  ],
  'entrepreneuriat-10-13': [
    ['Design thinking', 'Pensée design'],
    ['Business Model Canvas', 'Business Model Canvas'],
    ['Budgeting', 'Élaboration d’un budget'],
    ['Pitch deck', 'Présentation du projet'],
    ['Teamwork', 'Travail en équipe'],
  ],
  'robotique-14-18': [
    ['Arduino', 'Arduino'],
    ['STM32', 'STM32'],
    ['C++', 'C++'],
    ['PID control', 'Régulation PID'],
    ['Sensors and actuators', 'Capteurs et actionneurs'],
    ['Competition robotics', 'Robotique de compétition'],
  ],
  'python-14-18': [
    ['Python', 'Python'],
    ['Variables and functions', 'Variables et fonctions'],
    ['Loops and conditions', 'Boucles et conditions'],
    ['Data structures', 'Structures de données'],
    ['Algorithms', 'Algorithmes'],
    ['Debugging', 'Débogage'],
  ],
  'entrepreneuriat-14-18': [
    ['Business Model Canvas', 'Business Model Canvas'],
    ['Market research', 'Étude de marché'],
    ['Budgeting', 'Élaboration d’un budget'],
    ['Pitch deck', 'Présentation du projet'],
    ['Teamwork', 'Travail en équipe'],
  ],
};

export function defaultTechnologies(slug: string): LocalizedString[] {
  return (defaults[slug] ?? []).map(([en, fr]) => ({ en, fr }));
}
