import unittest, json
from lambda_function import plan

class TestPlan(unittest.TestCase):
    def setUp(self):
        with open("event.json") as f:
            self.rows = json.load(f)["requests"]

    def test_example(self):
        self.assertEqual(plan(100,self.rows), [79,13,8])

    def test_every_stock_level(self):
        for stock in range(171):
            result = plan(stock,self.rows)
            self.assertEqual(sum(result),min(stock,160))
            for given,r in zip(result,self.rows):
                self.assertTrue(0 <= given <= r["need"])

    def test_cold_first(self):
        self.assertEqual(plan(1,self.rows[::-1]), [0,0,1])

    def test_validation(self):
        for bad in [-1,False,2.5,10001]:
            with self.assertRaises(ValueError):
                plan(bad,self.rows)
