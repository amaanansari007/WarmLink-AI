import unittest
import json
from unittest.mock import patch

from lambda_function import plan
from gateway import handler
from insights_service import (
    generate_insights,
    validate_insights_input,
    validate_model_result,
)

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

    @patch.dict("os.environ", clear=True)
    @patch("gateway.generate_insights")
    def test_insights_disabled_by_default(self, model):
        data = {"stock": 5, "requests": [
            {"id":"shelter-1", "name":"A", "temp":3, "need":8}
        ]}
        event = {"httpMethod":"POST", "path":"/insights", "body":json.dumps(data)}
        self.assertEqual(handler(event, None)["statusCode"], 503)
        model.assert_not_called()

    def test_unknown_post(self):
        event = {"httpMethod":"POST", "path":"/unknown", "body":"{}"}
        self.assertEqual(handler(event, None)["statusCode"], 404)

    @patch.dict("os.environ", ENABLE_PAID_INSIGHTS="true")
    @patch("gateway.generate_insights")
    def test_insights_success(self, mock_insights):
        mock_insights.return_value = {
            "summary": "Some demand remains unmet.",
            "overall_risk": "MEDIUM",
            "shelter_insights": [
                {
                    "id": "shelter-1",
                    "risk_level": "LOW",
                    "risk_factors": [],
                    "explanation": "Most demand is covered.",
                }
            ],
            "allocation_explanation": "Colder shelters are prioritized.",
        }

        event = {
            "httpMethod": "POST",
            "path": "/insights",
            "body": json.dumps({
                "stock": 100,
                "requests": [
                    {
                        "id": "shelter-1",
                        "name": "Shelter A",
                        "need": 80,
                        "temp": 3,
                    }
                ],
            }),
        }

        response = handler(event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(
            json.loads(response["body"]),
            mock_insights.return_value,
        )

    @patch.dict("os.environ", ENABLE_PAID_INSIGHTS="true")
    @patch("gateway.generate_insights")
    def test_insights_bedrock_failure(self, mock_insights):
        mock_insights.side_effect = RuntimeError("Bedrock unavailable")

        event = {
            "httpMethod": "POST",
            "path": "/insights",
            "body": json.dumps({
                "stock": 100,
                "requests": [
                    {
                        "id": "shelter-1",
                        "name": "Shelter A",
                        "need": 80,
                        "temp": 3,
                    }
                ],
            }),
        }

        response = handler(event, None)

        self.assertEqual(response["statusCode"], 503)
        self.assertEqual(
            json.loads(response["body"]),
            {"error": "Insights unavailable"},
        )

    def test_insights_invalid_input(self):
        event = {
            "httpMethod": "POST",
            "path": "/insights",
            "body": json.dumps({
                "stock": -10,
                "requests": [
                    {
                        "id": "shelter-1",
                        "name": "Shelter A",
                        "need": 80,
                        "temp": 3,
                    }
                ],
            }),
        }

        response = handler(event, None)

        self.assertEqual(response["statusCode"], 400)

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

class TestInsightsValidation(unittest.TestCase):

    def setUp(self):
        self.data = {
            "stock": 100,
            "requests": [
                {
                    "id": "shelter-1",
                    "name": "Shelter A",
                    "need": 80,
                    "temp": 3,
                },
                {
                    "id": "shelter-2",
                    "name": "Shelter B",
                    "need": 50,
                    "temp": 6,
                },
            ],
        }

        self.valid_result = {
            "summary": "The plan covers the two shelters.",
            "overall_risk": "MEDIUM",
            "shelter_insights": [
                {
                    "id": "shelter-1",
                    "risk_level": "LOW",
                    "risk_factors": [],
                    "explanation": "Most of the requested blankets are covered.",
                },
                {
                    "id": "shelter-2",
                    "risk_level": "HIGH",
                    "risk_factors": ["Unmet blanket demand"],
                    "explanation": "Some requested blankets remain unallocated.",
                },
            ],
            "allocation_explanation": "The planner prioritizes coverage and colder shelters.",
        }

    def test_valid_input_and_allocation(self):
        requests, allocations = validate_insights_input(self.data)

        self.assertEqual(len(requests), 2)
        self.assertEqual(allocations, plan(100, [
            {"need": 80, "temp": 3},
            {"need": 50, "temp": 6},
        ]))

    def test_duplicate_ids_rejected(self):
        data = {
            **self.data,
            "requests": [
                self.data["requests"][0],
                {**self.data["requests"][1], "id": "shelter-1"},
            ],
        }

        with self.assertRaises(ValueError):
            validate_insights_input(data)

    def test_extra_request_fields_rejected(self):
        data = {
            **self.data,
            "requests": [
                {**self.data["requests"][0], "allocation": 80},
                self.data["requests"][1],
            ],
        }

        with self.assertRaises(ValueError):
            validate_insights_input(data)

    def test_valid_model_result(self):
        result = validate_model_result(
            self.valid_result,
            self.data["requests"],
        )

        self.assertEqual(result["overall_risk"], "MEDIUM")

    def test_reversed_shelter_order_is_valid(self):
        result = {
            **self.valid_result,
            "shelter_insights": list(
                reversed(self.valid_result["shelter_insights"])
            ),
        }

        validate_model_result(result, self.data["requests"])

    def test_duplicate_model_ids_rejected(self):
        result = {
            **self.valid_result,
            "shelter_insights": [
                self.valid_result["shelter_insights"][0],
                {
                    **self.valid_result["shelter_insights"][1],
                    "id": "shelter-1",
                },
            ],
        }

        with self.assertRaises(ValueError):
            validate_model_result(result, self.data["requests"])

    def test_missing_model_id_rejected(self):
        result = {
            **self.valid_result,
            "shelter_insights": self.valid_result["shelter_insights"][:1],
        }

        with self.assertRaises(ValueError):
            validate_model_result(result, self.data["requests"])

    def test_invalid_risk_level_rejected(self):
        result = {
            **self.valid_result,
            "overall_risk": "CRITICAL",
        }

        with self.assertRaises(ValueError):
            validate_model_result(result, self.data["requests"])

class TestInsightsService(unittest.TestCase):

    def test_generate_insights_with_mocked_bedrock(self):
        class FakeBedrock:
            def __init__(self):
                self.call_args = None

            def converse(self, **kwargs):
                self.call_args = kwargs

                return {
                    "output": {
                        "message": {
                            "content": [{
                                "text": json.dumps({
                                    "summary": "Some blanket demand remains unmet.",
                                    "overall_risk": "MEDIUM",
                                    "shelter_insights": [
                                        {
                                            "id": "shelter-1",
                                            "risk_level": "LOW",
                                            "risk_factors": [],
                                            "explanation": "Most of the demand is covered.",
                                        },
                                        {
                                            "id": "shelter-2",
                                            "risk_level": "HIGH",
                                            "risk_factors": ["Unmet blanket demand"],
                                            "explanation": "Some requested blankets remain unallocated.",
                                        },
                                    ],
                                    "allocation_explanation": "The planner prioritizes coverage and colder shelters.",
                                })
                            }]
                        }
                    }
                }

        fake_bedrock = FakeBedrock()

        data = {
            "stock": 100,
            "requests": [
                {
                    "id": "shelter-1",
                    "name": "Shelter A",
                    "need": 80,
                    "temp": 3,
                },
                {
                    "id": "shelter-2",
                    "name": "Shelter B",
                    "need": 50,
                    "temp": 6,
                },
            ],
        }

        result = generate_insights(data, fake_bedrock)

        self.assertEqual(result["overall_risk"], "MEDIUM")
        self.assertEqual(len(result["shelter_insights"]), 2)

        sent_data = json.loads(
            fake_bedrock.call_args["messages"][0]["content"][0]["text"]
        )

        self.assertEqual(
            sent_data["shelters"][0]["allocated"],
            plan(100, [
                {"need": 80, "temp": 3},
                {"need": 50, "temp": 6},
            ])[0],
        )

        self.assertEqual(
            fake_bedrock.call_args["inferenceConfig"]["maxTokens"],
            1200,
        )
