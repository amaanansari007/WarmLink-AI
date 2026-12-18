import unittest, json
from lambda_function import plan
from gateway import handler
from unittest.mock import patch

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

    
    def test_zero_stock(self):
        self.assertEqual(plan(0, self.rows), [0, 0, 0])

    def test_invalid_shelter_requests(self):
        invalid_requests = [
            [],
            [{}],
            [{"need": 80}],
            [{"temp": 3}],
            [{"need": -5, "temp": 3}],
            [{"need": 80, "temp": 3.5}],
            [{"need": True, "temp": 3}],
            ["invalid shelter"],
        ]

        for requests in invalid_requests:
            with self.subTest(requests=requests):
                with self.assertRaises(ValueError):
                    plan(100, requests)

    
class TestGateway(unittest.TestCase):

    def test_valid_post(self):
        event = {
            "httpMethod": "POST",
            "body": json.dumps({
                "stock": 100,
                "requests": [
                    {"need": 80, "temp": 3},
                    {"need": 50, "temp": 6},
                    {"need": 30, "temp": 8}
                ]
            })
        }

        response = handler(event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(
            json.loads(response["body"])["allocation"],
            [79, 13, 8]
        )

    def test_missing_body(self):
        response = handler({"httpMethod": "POST"}, None)
        self.assertEqual(response["statusCode"], 400)

    def test_invalid_json(self):
        response = handler(
            {"httpMethod": "POST", "body": "not-json"}, None
        )
        self.assertEqual(response["statusCode"], 400)

    def test_unsupported_method(self):
        response = handler({"httpMethod": "DELETE"}, None)
        self.assertEqual(response["statusCode"], 405)


class TestPersistenceRoutes(unittest.TestCase):

    @patch("gateway.save_request")
    def test_save_request(self, mock_save):
        mock_save.return_value = {
            "request_id": "req-1",
            "shelter_id": "shelter-A",
            "shelter_name": "Shelter A",
            "need": 80,
            "temp": 3,
        }

        event = {
            "httpMethod": "POST",
            "path": "/requests",
            "body": json.dumps({
                "shelter_id": "shelter-A",
                "shelter_name": "Shelter A",
                "need": 80,
                "temp": 3,
            }),
        }

        result = handler(event, None)

        self.assertEqual(result["statusCode"], 201)
        mock_save.assert_called_once()

    @patch("gateway.get_requests")
    def test_get_requests(self, mock_get):
        mock_get.return_value = [{"request_id": "req-1"}]

        result = handler({
            "httpMethod": "GET",
            "path": "/requests",
        }, None)

        self.assertEqual(result["statusCode"], 200)
        self.assertEqual(
            json.loads(result["body"])["requests"],
            [{"request_id": "req-1"}],
        )

    @patch("gateway.get_requests")
    def test_confirm_unknown_request(self, mock_get):
        mock_get.return_value = []

        result = handler({
            "httpMethod": "POST",
            "path": "/confirm",
            "body": json.dumps({
                "stock": 100,
                "request_ids": ["missing-id"],
            }),
        }, None)

        self.assertEqual(result["statusCode"], 400)

    @patch("gateway.save_allocation")
    @patch("gateway.get_requests")
    def test_confirm_saved_request(self, mock_get, mock_save):
        mock_get.return_value = [{
            "request_id": "req-1",
            "shelter_id": "shelter-A",
            "shelter_name": "Shelter A",
            "need": 80,
            "temp": 3,
        }]
        mock_save.return_value = {"allocation_id": "alloc-1"}

        result = handler({
            "httpMethod": "POST",
            "path": "/confirm",
            "body": json.dumps({
                "stock": 50,
                "request_ids": ["req-1"],
            }),
        }, None)

        self.assertEqual(result["statusCode"], 201)
        mock_save.assert_called_once()

    
    @patch("gateway.get_requests")
    def test_confirm_duplicate_request_ids(self, mock_get):
        result = handler({
            "httpMethod": "POST",
            "path": "/confirm",
            "body": json.dumps({
                "stock": 100,
                "request_ids": ["req-1", "req-1"],
            }),
        }, None)

        self.assertEqual(result["statusCode"], 400)
        mock_get.assert_not_called()

    @patch("gateway.save_request")
    def test_save_request_invalid_demand(self, mock_save):
        result = handler({
            "httpMethod": "POST",
            "path": "/requests",
            "body": json.dumps({
                "shelter_id": "shelter-A",
                "shelter_name": "Shelter A",
                "need": -10,
                "temp": 3,
            }),
        }, None)

        self.assertEqual(result["statusCode"], 400)
        mock_save.assert_not_called()

    @patch("gateway.get_requests", side_effect=RuntimeError("DB unavailable"))
    def test_database_failure(self, mock_get):
        result = handler({
            "httpMethod": "GET",
            "path": "/requests",
        }, None)

        self.assertEqual(result["statusCode"], 500)

