const challenges = [
    {
        id: 1,
        text: "اكتب دالة `sumEven(n)` ترجع مجموع الأعداد الزوجية من 1 إلى n",
        testCases: [
            { input: [10], expected: 30 },
            { input: [20], expected: 110 }
        ],
        difficulty: "easy"
    },
    {
        id: 2,
        text: "اكتب دالة `isPrime(num)` ترجع true إذا كان العدد أوليًا وإلا false",
        testCases: [
            { input: [7], expected: true },
            { input: [10], expected: false }
        ],
        difficulty: "easy"
    }
];

function getRandomChallenge() {
    const randomIndex = Math.floor(Math.random() * challenges.length);
    return { ...challenges[randomIndex] };
}

function getChallengeById(id) {
    return challenges.find(c => c.id === id);
}

module.exports = {
    challenges,
    getRandomChallenge,
    getChallengeById
};